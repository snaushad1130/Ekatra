import time

from sqlalchemy import text

from app.core.db import SessionLocal
from app.core.logging import get_logger, setup_logging
from app.modules.catalog.logos import resize_builder_logos
from app.modules.groups.service import expire_closed_groups
from app.modules.identity.photos import resize_pending
from app.modules.notifications.service import deliver_contact_mail, deliver_reset_mail

setup_logging()
log = get_logger("app.jobs")


def main() -> None:
    started = time.perf_counter()
    db = SessionLocal()
    status = "ok"
    try:
        locked = db.execute(text("SELECT GET_LOCK('ekatra_jobs', 0)")).scalar()
        if locked:
            try:
                status = deliver_contact_mail(db)
                try:
                    reset_status = deliver_reset_mail(db)
                except Exception:
                    log.exception(
                        "reset mail failed",
                        extra={
                            "source": "cron",
                            "request_id": "deliver_reset",
                            "route": "deliver_reset",
                            "status": 500,
                            "duration_ms": int((time.perf_counter() - started) * 1000),
                            "user_id": "-",
                        },
                    )
                else:
                    log.info(
                        "deliver reset mail",
                        extra={
                            "source": "cron",
                            "request_id": "deliver_reset",
                            "route": "deliver_reset",
                            "status": reset_status,
                            "duration_ms": int((time.perf_counter() - started) * 1000),
                            "user_id": "-",
                        },
                    )
                try:
                    resized = resize_pending(db) + resize_builder_logos(db)
                except Exception:
                    log.exception(
                        "resize photos failed",
                        extra={
                            "source": "cron",
                            "request_id": "resize_photos",
                            "route": "resize_photos",
                            "status": 500,
                            "duration_ms": int((time.perf_counter() - started) * 1000),
                            "user_id": "-",
                        },
                    )
                else:
                    if resized:
                        log.info(
                            "resize photos",
                            extra={
                                "source": "cron",
                                "request_id": "resize_photos",
                                "route": "resize_photos",
                                "status": "ok",
                                "duration_ms": int((time.perf_counter() - started) * 1000),
                                "user_id": "-",
                            },
                        )
                try:
                    expired = expire_closed_groups(db)
                except Exception:
                    log.exception(
                        "expire groups failed",
                        extra={
                            "source": "cron",
                            "request_id": "expire_groups",
                            "route": "expire_groups",
                            "status": 500,
                            "duration_ms": int((time.perf_counter() - started) * 1000),
                            "user_id": "-",
                        },
                    )
                else:
                    if expired:
                        log.info(
                            "expire groups",
                            extra={
                                "source": "cron",
                                "request_id": "expire_groups",
                                "route": "expire_groups",
                                "status": "ok",
                                "duration_ms": int((time.perf_counter() - started) * 1000),
                                "user_id": "-",
                            },
                        )
            finally:
                db.execute(text("SELECT RELEASE_LOCK('ekatra_jobs')"))
                db.commit()
        else:
            status = "skipped"
    except Exception:
        status = "error"
        log.exception(
            "contact mail failed",
            extra={
                "source": "cron",
                "request_id": "deliver_mail",
                "route": "deliver_mail",
                "status": 500,
                "duration_ms": int((time.perf_counter() - started) * 1000),
                "user_id": "-",
            },
        )
        return
    finally:
        db.close()
    level = log.warning if status == "not_configured" else log.info
    level(
        "deliver contact mail",
        extra={
            "source": "cron",
            "request_id": "deliver_mail",
            "route": "deliver_mail",
            "status": status,
            "duration_ms": int((time.perf_counter() - started) * 1000),
            "user_id": "-",
        },
    )


if __name__ == "__main__":
    main()
