"""Run the existing backend and nginx as one Cloud Run ingress container."""

import os
import re
from pathlib import Path
import signal
import subprocess
import sys
import time
from http.client import HTTPConnection, HTTPException


def configure_nginx(port, health_path, template, output):
    if not re.fullmatch(r"[0-9]{1,5}", port) or not 1 <= int(port) <= 65535 or int(port) == 8000:
        raise ValueError("PORT must be a valid ingress port distinct from backend port 8000")
    if not re.fullmatch(r"/[A-Za-z0-9/_.~%-]*", health_path):
        raise ValueError("COMBINED_BACKEND_HEALTH must be an absolute URL path")
    config = template.read_text(encoding="utf-8")
    if "__PORT__" not in config or "__HEALTH__" not in config:
        raise ValueError("The nginx template requires __PORT__ and __HEALTH__")
    output.write_text(config.replace("__PORT__", str(int(port))).replace("__HEALTH__", health_path), encoding="utf-8")


def backend_ready(path, port=8000):
    connection = HTTPConnection("127.0.0.1", port, timeout=2)
    try:
        connection.request("GET", path)
        return connection.getresponse().status == 200
    except (HTTPException, OSError):
        return False
    finally:
        connection.close()


def main():
    children = []
    stopping = False

    def stop(_signal, _frame):
        nonlocal stopping
        stopping = True

    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    result = 1
    try:
        if len(sys.argv) < 2:
            raise RuntimeError("Missing backend command")
        health_path = os.environ.get("COMBINED_BACKEND_HEALTH", "/health")
        configure_nginx(os.environ.get("PORT", "8080"), health_path,
                        Path("/etc/nginx/templates/default.conf.template"), Path("/etc/nginx/conf.d/default.conf"))
        backend = subprocess.Popen(sys.argv[1:])
        children.append((backend, signal.SIGTERM))
        deadline = time.monotonic() + 100
        while not stopping:
            if backend.poll() is not None:
                raise RuntimeError("Backend exited before becoming ready")
            if backend_ready(health_path):
                break
            if time.monotonic() >= deadline:
                raise RuntimeError("Backend startup health check timed out")
            time.sleep(0.2)
        if not stopping:
            nginx = subprocess.Popen(["nginx", "-g", "daemon off;"])
            children.append((nginx, signal.SIGQUIT))
            print("Backend health check passed; nginx process started", flush=True)
        while not stopping:
            for process, _ in children:
                if process.poll() is not None:
                    raise RuntimeError("A managed process exited; stopping the container")
            time.sleep(0.2)
        result = 0
    finally:
        for process, graceful_signal in reversed(children):
            if process.poll() is None:
                process.send_signal(graceful_signal)
        deadline = time.monotonic() + 8
        for process, _ in children:
            try:
                process.wait(timeout=max(0.01, deadline - time.monotonic()))
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()
    return result


if __name__ == "__main__":
    sys.exit(main())
