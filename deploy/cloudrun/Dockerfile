# Production image for Cloud Run: nginx serves the built React app and forwards /api/ to FastAPI.
# Build context is a staging folder made by deploy/cloudrun/build.sh (committed code only, no .env).

FROM node:22-alpine AS frontend
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/index.html frontend/vite.config.js frontend/postcss.config.js frontend/tailwind.config.js ./
COPY frontend/src ./src
RUN npm run build

FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 COMBINED_BACKEND_HEALTH=/api/health
RUN apt-get update && apt-get install -y --no-install-recommends nginx && rm -rf /var/lib/apt/lists/* \
    && rm -f /etc/nginx/sites-enabled/default /etc/nginx/conf.d/default.conf \
    && useradd --create-home --uid 10001 app
WORKDIR /app/backend
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/app ./app
COPY backend/alembic ./alembic
COPY backend/alembic.ini ./
COPY --from=frontend /build/dist /usr/share/nginx/html
COPY deploy/cloudrun/nginx.conf /etc/nginx/nginx.conf
COPY deploy/cloudrun/default.conf.template /etc/nginx/templates/default.conf.template
COPY deploy/cloudrun/supervise.py /opt/supervise.py
# The app user writes the nginx site config at start-up and uses nginx's temp folders.
RUN mkdir -p /etc/nginx/conf.d /var/lib/nginx /var/log/nginx \
    && chown -R app:app /etc/nginx/conf.d /var/lib/nginx /var/log/nginx
USER app
EXPOSE 8080
# Web service. The same image runs jobs with another command:
#   alembic upgrade head | python -m app.seed | python -m app.jobs.auto_close
CMD ["python", "/opt/supervise.py", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "127.0.0.1"]
