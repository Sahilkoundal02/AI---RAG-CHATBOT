from fastapi import APIRouter, HTTPException, Request
from app.models.schemas import QueryRequest, QueryResponse, ChatRequest, ChatResponse, SourceChunk
from app.services.retrieval_service import RetrievalService
from app.services.embedding_service import EmbeddingService
from app.services.llm_service import LLMService
import logging

router = APIRouter()
logger = logging.getLogger(__name__)


def verify_service_secret(request: Request):
    from app.config import get_settings
    settings = get_settings()
    if settings.service_secret:
        secret = request.headers.get("X-Service-Secret")
        if secret != settings.service_secret:
            raise HTTPException(status_code=403, detail="Forbidden")


@router.post("/query", response_model=QueryResponse)
async def rag_query(body: QueryRequest, request: Request):
    verify_service_secret(request)

    from app.main import get_services
    services = get_services()
    embedding_service: EmbeddingService = services["embedding"]
    retrieval_service: RetrievalService = services["retrieval"]
    llm_service: LLMService = services["llm"]

    # Embed query
    query_embedding = await embedding_service.embed_text(body.question)

    # Hybrid retrieval
    chunks = await retrieval_service.hybrid_retrieve(
        query=body.question,
        query_embedding=query_embedding,
        document_ids=body.document_ids,
        user_id=body.user_id,
    )

    if not chunks:
        return QueryResponse(
            answer="I couldn't find relevant information in the provided documents to answer your question.",
            sources=[],
            score=0.0,
        )

    # Build context
    context = retrieval_service.build_context(chunks)

    # Build prompt
    prompt = f"""Context from documents:
{context}

Question: {body.question}

Please answer the question based on the context above."""

    # Format history
    history = [{"role": m.role, "content": m.content} for m in body.conversation_history]

    # Generate answer
    system_prompt = llm_service.build_rag_system_prompt()
    answer = await llm_service.generate_with_history(
        question=prompt,
        conversation_history=history[:-1] if history else [],  # exclude last (current question)
        system_prompt=system_prompt,
    )

    # Build source list
    sources = [
        SourceChunk(
            document_id=c["document_id"],
            chunk_index=c["chunk_index"],
            text=c["chunk_text"][:300] + "..." if len(c["chunk_text"]) > 300 else c["chunk_text"],
            score=float(c.get("final_score", c.get("rrf_score", 0))),
        )
        for c in chunks[:3]
    ]

    avg_score = sum(c.score for c in sources) / len(sources) if sources else 0.0

    return QueryResponse(answer=answer, sources=sources, score=avg_score)


@router.post("/chat", response_model=ChatResponse)
async def general_chat(body: ChatRequest, request: Request):
    verify_service_secret(request)

    from app.main import get_services
    services = get_services()
    llm_service: LLMService = services["llm"]

    history = [{"role": m.role, "content": m.content} for m in body.conversation_history]
    system_prompt = llm_service.build_general_system_prompt()

    answer = await llm_service.generate_with_history(
        question=body.question,
        conversation_history=history,
        system_prompt=system_prompt,
    )

    return ChatResponse(answer=answer)