from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from uuid import UUID


class IngestResponse(BaseModel):
    document_id: str
    chunk_count: int
    status: str
    message: str


class ConversationMessage(BaseModel):
    role: str
    content: str


class QueryRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=5000)
    document_ids: List[str]
    user_id: str
    conversation_history: List[ConversationMessage] = []


class ChatRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=5000)
    conversation_history: List[ConversationMessage] = []


class SourceChunk(BaseModel):
    document_id: str
    chunk_index: int
    text: str
    score: float


class QueryResponse(BaseModel):
    answer: str
    sources: List[SourceChunk] = []
    score: float = 0.0


class ChatResponse(BaseModel):
    answer: str


class HealthResponse(BaseModel):
    status: str
    ollama: str
    database: str
    models: Dict[str, Any] = {}