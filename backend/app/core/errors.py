from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

# Localize the default validation message for the target application.
VALIDATION_MESSAGE = 'Please check the highlighted fields.'


class ApiError(Exception):
    """Application error returned in the shared error envelope."""

    def __init__(self, status: int, code: str, message: str, fields: list[dict] | None = None):
        super().__init__(message)
        self.status, self.code, self.message, self.fields = status, code, message, fields


def error_response(error: ApiError) -> JSONResponse:
    content = {'code': error.code, 'message': error.message}
    if error.fields:
        content['fields'] = error.fields
    return JSONResponse(status_code=error.status, content={'error': content})


def validation_error(error: RequestValidationError) -> ApiError:
    """Convert FastAPI validation errors into field-level errors for the form.

    Remove the location prefix (body/query/path) and retain the Pydantic error type for translation.
    """
    fields = [
        {'field': '.'.join(str(part) for part in item['loc'][1:]) or str(item['loc'][0]), 'type': item['type'], 'message': item['msg']}
        for item in error.errors()
    ]
    return ApiError(422, 'VALIDATION_ERROR', VALIDATION_MESSAGE, fields)
