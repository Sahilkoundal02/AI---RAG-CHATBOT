import asyncpg
import numpy as np
from typing import List, Optional, Tuple
import logging
import json

logger = logging.getLogger(__name__)


class VectorStore:
    def __init__(self, database_url: str, embed_dim: int = 768):
        self.database_url = database_url
        self.embed_dim = embed_dim
        self.pool: Optional[asyncpg.Pool] = None

    async def initialize(self):
        """Create connection pool."""
        self.pool = await asyncpg.create_pool(
            self.database_url,
            min_size=2,
            max_size=10,
            command_timeout=60,
        )
        logger.info("VectorStore: connection pool initialized")

    async def upsert_chunk(
        self,
        document_id: str,
        user_id: str,
        chunk_index: int,
        chunk_text: str,
        chunk_type: str,
        embedding: List[float],
        metadata: dict = None,
    ):
        """Insert a document chunk with its embedding."""
        emb_str = f"[{','.join(str(x) for x in embedding)}]"
        meta_json = json.dumps(metadata or {})

        await self.pool.execute(
            """
            INSERT INTO document_chunks 
                (document_id, user_id, chunk_index, chunk_text, chunk_type, embedding, metadata)
            VALUES ($1, $2, $3, $4, $5, $6::vector, $7::jsonb)
            ON CONFLICT DO NOTHING
            """,
            document_id, user_id, chunk_index, chunk_text, chunk_type, emb_str, meta_json
        )

    async def vector_search(
        self,
        query_embedding: List[float],
        document_ids: List[str],
        user_id: str,
        top_k: int = 5,
    ) -> List[dict]:
        """Vector similarity search using pgvector."""
        emb_str = f"[{','.join(str(x) for x in query_embedding)}]"

        rows = await self.pool.fetch(
            """
            SELECT 
                dc.id,
                dc.document_id,
                dc.chunk_index,
                dc.chunk_text,
                dc.chunk_type,
                dc.metadata,
                1 - (dc.embedding <=> $1::vector) AS cosine_score
            FROM document_chunks dc
            WHERE dc.document_id = ANY($2::uuid[])
              AND dc.user_id = $3
            ORDER BY dc.embedding <=> $1::vector
            LIMIT $4
            """,
            emb_str, document_ids, user_id, top_k * 2
        )

        return [dict(r) for r in rows]

    async def keyword_search(
        self,
        query: str,
        document_ids: List[str],
        user_id: str,
        top_k: int = 5,
    ) -> List[dict]:
        """Full-text keyword search using PostgreSQL tsvector."""
        rows = await self.pool.fetch(
            """
            SELECT
                dc.id,
                dc.document_id,
                dc.chunk_index,
                dc.chunk_text,
                dc.chunk_type,
                dc.metadata,
                ts_rank(to_tsvector('english', dc.chunk_text), plainto_tsquery('english', $1)) AS keyword_score
            FROM document_chunks dc
            WHERE dc.document_id = ANY($2::uuid[])
              AND dc.user_id = $3
              AND to_tsvector('english', dc.chunk_text) @@ plainto_tsquery('english', $1)
            ORDER BY keyword_score DESC
            LIMIT $4
            """,
            query, document_ids, user_id, top_k
        )

        return [dict(r) for r in rows]

    async def delete_document_chunks(self, document_id: str, user_id: str):
        """Delete all chunks for a document."""
        result = await self.pool.execute(
            "DELETE FROM document_chunks WHERE document_id = $1 AND user_id = $2",
            document_id, user_id
        )
        logger.info(f"Deleted chunks for document {document_id}: {result}")

    async def close(self):
        if self.pool:
            await self.pool.close()