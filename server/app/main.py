import time
import uuid

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.middleware.sessions import SessionMiddleware

from app.api.v1.account import router as account_router
from app.api.v1.admin import router as admin_router
from app.api.v1.builder import router as builder_router
from app.api.v1.complaints import router as complaints_router
from app.api.v1.contact import router as contact_router
from app.api.v1.enquiries import router as enquiries_router
from app.api.v1.auth import router as auth_router
from app.api.v1.bookings import router as bookings_router
from app.api.v1.groups import router as groups_router
from app.api.v1.catalog import router as catalog_router
from app.api.v1.home import router as home_router
from app.api.v1.listings import router as listings_router
from app.api.v1.notifications import router as notifications_router
from app.core.config import get_settings
from app.core.db import SessionLocal
from app.core.logging import get_logger, setup_logging

setup_logging()
log = get_logger("app.api")
settings = get_settings()


class AccessLogMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        request_id = uuid.uuid4().hex[:8]
        request.state.request_id = request_id
        started = time.perf_counter()
        response = await call_next(request)
        status = response.status_code
        user_id = "-"
        if hasattr(request, "session"):
            stored = request.session.get("user_id")
            if stored:
                user_id = str(stored)
        log.info(
            "request",
            extra={
                "source": "api",
                "request_id": request_id,
                "route": request.url.path,
                "status": status,
                "duration_ms": int((time.perf_counter() - started) * 1000),
                "user_id": user_id,
            },
        )
        response.headers["X-Request-Id"] = request_id
        return response


def _request_id(request: Request) -> str | None:
    return getattr(request.state, "request_id", None)


def create_app() -> FastAPI:
    app = FastAPI(title="Ekatra", docs_url=None, redoc_url=None)
    app.add_middleware(AccessLogMiddleware)
    app.add_middleware(
        SessionMiddleware,
        secret_key=settings.secret_key,
        session_cookie=settings.session_cookie_name,
        max_age=settings.session_max_age_seconds,
        same_site="lax",
        https_only=settings.cookie_secure,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

    @app.exception_handler(HTTPException)
    async def http_error(request: Request, exc: HTTPException):
        detail = exc.detail if isinstance(exc.detail, dict) else {"code": "error", "message": "Request failed."}
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": detail, "request_id": _request_id(request)},
        )

    @app.exception_handler(RequestValidationError)
    async def invalid_input(request: Request, exc: RequestValidationError):
        message = "Check the form and try again."
        errors = exc.errors()
        if errors:
            message = str(errors[0].get("msg", message)).removeprefix("Value error, ")
        return JSONResponse(
            status_code=422,
            content={
                "error": {"code": "invalid_input", "message": message},
                "request_id": _request_id(request),
            },
        )

    @app.exception_handler(Exception)
    async def unexpected(request: Request, exc: Exception):
        request_id = _request_id(request) or "-"
        log.exception(
            "unhandled exception",
            extra={
                "source": "api",
                "request_id": request_id,
                "route": request.url.path,
                "status": 500,
                "duration_ms": "-",
                "user_id": "-",
            },
        )
        return JSONResponse(
            status_code=500,
            content={
                "error": {"code": "server_error", "message": "Something went wrong."},
                "request_id": request_id,
            },
        )

    def health() -> dict:
        return {"status": "ok"}

    def ready() -> dict:
        db = SessionLocal()
        try:
            db.execute(text("SELECT 1"))
        finally:
            db.close()
        return {"status": "ok"}

    app.add_api_route("/health", health, methods=["GET"])
    app.add_api_route("/ready", ready, methods=["GET"])
    app.include_router(auth_router, prefix="/api/v1")
    app.include_router(admin_router, prefix="/api/v1")
    app.include_router(account_router, prefix="/api/v1")
    app.include_router(builder_router, prefix="/api/v1")
    app.include_router(home_router, prefix="/api/v1")
    app.include_router(catalog_router, prefix="/api/v1")
    app.include_router(listings_router, prefix="/api/v1")
    app.include_router(groups_router, prefix="/api/v1")
    app.include_router(bookings_router, prefix="/api/v1")
    app.include_router(complaints_router, prefix="/api/v1")
    app.include_router(notifications_router, prefix="/api/v1")
    app.include_router(contact_router, prefix="/api/v1")
    app.include_router(enquiries_router, prefix="/api/v1")
    return app


app = create_app()
