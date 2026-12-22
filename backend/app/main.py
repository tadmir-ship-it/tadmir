from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException

from .api import auth, change_logs, claims, dashboard, health, public, settings
from .core.errors import ApiError, error_response, validation_error


def create_app() -> FastAPI:
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @app.exception_handler(ApiError)
    async def api_error_handler(request: Request, error: ApiError):
        return error_response(error)

    @app.exception_handler(RequestValidationError)
    async def request_validation_handler(request: Request, error: RequestValidationError):
        return error_response(validation_error(error))

    @app.exception_handler(StarletteHTTPException)
    async def http_error_handler(request: Request, error: StarletteHTTPException):
        code = 'NOT_FOUND' if error.status_code == 404 else 'HTTP_ERROR'
        return error_response(ApiError(error.status_code, code, str(error.detail)))

    for module in (health, auth, public, claims, dashboard, settings, change_logs):
        app.include_router(module.router, prefix='/api')
    return app


app = create_app()
