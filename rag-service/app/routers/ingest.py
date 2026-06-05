from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Depends, Request
from app.models.schemas import IngestResponse
from app.services.pdf_service import PDFService
from app.services.chunking_service import ChunkingService
from app.services.embedding_service import EmbeddingService
from app.services.vector_store import VectorStore
from app.config import get_settings
import logging
import shutil
import os

router = APIRouter()
logger = logging.getLogger(__name__)


def verify_service_secret(request: Request):
    settings = get_settings()
    if settings.service_secret:
        secret = request.headers.get("X-Service-Secret")
        if secret != settings.service_secret:
            raise HTTPException(status_code=403, detail="Forbidden")


@router.post("/ingest", response_model=IngestResponse)
async def ingest_document(
    request: Request,
    file: UploadFile = File(...),
    document_id: str = Form(...),
    user_id: str = Form(...),
):
    verify_service_secret(request)
    settings = get_settings()

    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files supported")

    # Save uploaded file
    save_dir = os.path.join(settings.upload_dir, user_id)
    os.makedirs(save_dir, exist_ok=True)
    file_path = os.path.join(save_dir, f"{document_id}.pdf")

    with open(file_path, "wb") as f:
        shutil.copyfileobj(file.file, f)

    logger.info(f"Saved file for document {document_id}: {file_path}")

    # Extract text
    pdf_service = PDFService()
    text = pdf_service.extract_text(file_path)

    if not text.strip():
        raise HTTPException(status_code=422, detail="Could not extract text from PDF")

    # Dual chunking
    chunking = ChunkingService(
        chunk_size=settings.chunk_size,
        chunk_overlap=settings.chunk_overlap
    )
    chunks = chunking.chunk_dual(text)

    if not chunks:
        raise HTTPException(status_code=422, detail="No chunks generated")

    # Embed chunks
    from app.main import get_services
    services = get_services()
    embedding_service: EmbeddingService = services["embedding"]
    vector_store: VectorStore = services["vector_store"]

    chunk_texts = [c.text for c in chunks]
    embeddings = await embedding_service.embed_batch(chunk_texts)

    # Store in vector DB
    for chunk, embedding in zip(chunks, embeddings):
        await vector_store.upsert_chunk(
            document_id=document_id,
            user_id=user_id,
            chunk_index=chunk.index,
            chunk_text=chunk.text,
            chunk_type=chunk.chunk_type,
            embedding=embedding,
            metadata=chunk.metadata,
        )

    logger.info(f"Ingested {len(chunks)} chunks for document {document_id}")

    return IngestResponse(
        document_id=document_id,
        chunk_count=len(chunks),
        status="ready",
        message=f"Successfully processed {len(chunks)} chunks",
    )


@router.delete("/documents/{document_id}")
async def delete_document(document_id: str, request: Request):
    verify_service_secret(request)
    from app.main import get_services
    services = get_services()
    vector_store: VectorStore = services["vector_store"]

    body = await request.json()
    user_id = body.get("user_id")

    await vector_store.delete_document_chunks(document_id, user_id)
    return {"message": "Document chunks deleted", "document_id": document_id}