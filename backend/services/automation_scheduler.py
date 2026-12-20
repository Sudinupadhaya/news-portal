import asyncio
import logging
import os

from services.news_ingestion import run_ingestion

logger = logging.getLogger(__name__)


def _env_bool(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _env_seconds(name: str, default: int) -> int:
    try:
        return max(1, int(os.getenv(name, str(default))))
    except ValueError:
        logger.warning("%s is invalid; using %s seconds.", name, default)
        return default


async def run_automation_scheduler() -> None:
    initial_delay = _env_seconds("AUTOMATION_INITIAL_DELAY_SECONDS", 10)
    interval = _env_seconds("AUTOMATION_INTERVAL_SECONDS", 3600)
    auto_publish = _env_bool("AUTO_PUBLISH", True)

    await asyncio.sleep(initial_delay)
    while True:
        try:
            result = await asyncio.to_thread(run_ingestion, "ne", auto_publish)
            logger.info(
                "Automated ingestion completed: created=%s waiting=%s skipped=%s errors=%s",
                result["created"],
                result["waiting"],
                result["skipped"],
                len(result["errors"]),
            )
        except Exception:
            logger.exception("Automated ingestion failed.")
        await asyncio.sleep(interval)
