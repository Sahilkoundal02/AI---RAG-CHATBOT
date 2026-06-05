import logging
import os
from contextlib import asynccontextmanager
from typing import Dict, Any

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.services.embedding_service import EmbeddingService
from app.services.vector_store import VectorStore
from app.services.retrieval_service import RetrievalService
from app.services.llm_service import LLMService
from app.routers import ingest, query

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

_services: Dict[str, Any] = {}


def get_services() -> Dict[str, Any]:
    return _services


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown lifecycle."""
    settings = get_settings()
    logger.info("Starting RAG service...")

    # Initialize services
    embedding_service = EmbeddingService(
        base_url=settings.ollama_base_url,
        model=settings.embed_model,
    )

    llm_service = LLMService(
        base_url=settings.ollama_base_url,
        model=settings.llm_model,
    )

    vector_store = VectorStore(
        database_url=settings.database_url,
        embed_dim=settings.embed_dim,
    )
    await vector_store.initialize()

    retrieval_service = RetrievalService(
        vector_store=vector_store,
        embedding_service=embedding_service,
        top_k=settings.top_k,
    )

    _services.update({
        "embedding": embedding_service,
        "llm": llm_service,
        "vector_store": vector_store,
        "retrieval": retrieval_service,
    })

    logger.info("All services initialized")

    yield

    # Cleanup
    logger.info("Shutting down RAG service...")
    await embedding_service.close()
    await llm_service.close()
    await vector_store.close()


app = FastAPI(
    title="RAG Service",
    version="1.0.0",
    description="Production-grade RAG service with hybrid retrieval",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled error: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
    )


app.include_router(ingest.router, tags=["ingest"])
app.include_router(query.router, tags=["query"])


@app.get("/health")
async def health():
    settings = get_settings()
    services = get_services()

    db_ok = False
    ollama_ok = False
    model_info = {}

    try:
        vector_store: VectorStore = services.get("vector_store")
        if vector_store and vector_store.pool:
            await vector_store.pool.fetchval("SELECT 1")
            db_ok = True
    except Exception as e:
        logger.warning(f"DB health check failed: {e}")

    try:
        llm_service: LLMService = services.get("llm")
        if llm_service:
            model_info = await llm_service.check_availability()
            ollama_ok = model_info.get("available", False)
    except Exception as e:
        logger.warning(f"Ollama health check failed: {e}")

    status = "healthy" if (db_ok and ollama_ok) else "degraded"
    return {
        "status": status,
        "database": "healthy" if db_ok else "unhealthy",
        "ollama": "healthy" if ollama_ok else "unhealthy",
        "models": model_info,
    }