import asyncio
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database.migrate import migrate

from routers.articles import router as articles_router
from routers.admin import router as admin_router
from routers.contact import router as contact_router
from services.automation_scheduler import run_automation_scheduler


def _automation_enabled() -> bool:
    value = os.getenv("AUTOMATION_ENABLED", "true")
    return value.strip().lower() in {"1", "true", "yes", "on"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    migrate()
    scheduler_task = None
    if _automation_enabled():
        scheduler_task = asyncio.create_task(
            run_automation_scheduler(),
            name="news-automation-scheduler",
        )
    try:
        yield
    finally:
        if scheduler_task:
            scheduler_task.cancel()
            await asyncio.gather(scheduler_task, return_exceptions=True)

app = FastAPI(
    title="AI News Portal",
    description="Automated AI-powered Nepal News Portal",
    version="1.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://192.168.1.103:3000",
        *(origin.strip() for origin in os.getenv("CORS_ORIGINS", "").split(",") if origin.strip()),
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(articles_router)
app.include_router(admin_router)
app.include_router(contact_router)


@app.get("/")
def home():
    return {
        "status": "success",
        "message": "AI News Portal Backend is running!"
    }


@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "backend": "FastAPI",
        "database": "PostgreSQL",
        "project": "AI News Portal"
    }
