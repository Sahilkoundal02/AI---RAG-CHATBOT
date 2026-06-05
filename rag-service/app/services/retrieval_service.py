from typing import List, Dict, Any, Tuple
import logging
from rank_bm25 import BM25Okapi
import numpy as np

logger = logging.getLogger(__name__)


class RetrievalService:
    def __init__(self, vector_store, embedding_service, top_k: int = 5):
        self.vector_store = vector_store
        self.embedding_service = embedding_service
        self.top_k = top_k

    async def hybrid_retrieve(
        self,
        query: str,
        query_embedding: List[float],
        document_ids: List[str],
        user_id: str,
    ) -> List[Dict]:
        """Hybrid retrieval combining vector + keyword search with reranking."""

        # 1. Vector search
        vector_results = await self.vector_store.vector_search(
            query_embedding=query_embedding,
            document_ids=document_ids,
            user_id=user_id,
            top_k=self.top_k * 2,
        )

        # 2. Keyword search
        keyword_results = await self.vector_store.keyword_search(
            query=query,
            document_ids=document_ids,
            user_id=user_id,
            top_k=self.top_k * 2,
        )

        # 3. Merge and rerank
        merged = self._merge_results(vector_results, keyword_results)
        reranked = self._rerank(query, merged)

        top_results = reranked[:self.top_k]
        logger.info(f"Hybrid retrieval: {len(vector_results)} vector + {len(keyword_results)} keyword → {len(top_results)} final")
        return top_results

    def _merge_results(
        self, vector_results: List[Dict], keyword_results: List[Dict]
    ) -> List[Dict]:
        """Merge vector and keyword results with RRF (Reciprocal Rank Fusion)."""
        scores: Dict[str, Dict] = {}

        k = 60  # RRF constant

        # Vector results
        for rank, result in enumerate(vector_results):
            chunk_id = str(result["id"])
            rrf_score = 1.0 / (k + rank + 1)
            if chunk_id not in scores:
                scores[chunk_id] = {**result, "rrf_score": 0.0, "vector_score": 0.0, "keyword_score": 0.0}
            scores[chunk_id]["rrf_score"] += rrf_score
            scores[chunk_id]["vector_score"] = float(result.get("cosine_score", 0))

        # Keyword results
        for rank, result in enumerate(keyword_results):
            chunk_id = str(result["id"])
            rrf_score = 1.0 / (k + rank + 1)
            if chunk_id not in scores:
                scores[chunk_id] = {**result, "rrf_score": 0.0, "vector_score": 0.0, "keyword_score": 0.0}
            scores[chunk_id]["rrf_score"] += rrf_score
            scores[chunk_id]["keyword_score"] = float(result.get("keyword_score", 0))

        merged = list(scores.values())
        merged.sort(key=lambda x: x["rrf_score"], reverse=True)
        return merged

    def _rerank(self, query: str, candidates: List[Dict]) -> List[Dict]:
        """BM25-based reranking on top of RRF results."""
        if not candidates:
            return candidates

        corpus = [c["chunk_text"].lower().split() for c in candidates]
        query_tokens = query.lower().split()

        try:
            bm25 = BM25Okapi(corpus)
            bm25_scores = bm25.get_scores(query_tokens)
        except Exception as e:
            logger.warning(f"BM25 reranking failed: {e}")
            return candidates

        # Normalize BM25 scores
        max_bm25 = max(bm25_scores) if max(bm25_scores) > 0 else 1.0

        for i, candidate in enumerate(candidates):
            bm25_norm = bm25_scores[i] / max_bm25
            # Final score: weighted combination
            candidate["final_score"] = (
                0.5 * candidate["rrf_score"] * 60 +  # scale RRF
                0.3 * candidate.get("vector_score", 0) +
                0.2 * bm25_norm
            )

        candidates.sort(key=lambda x: x["final_score"], reverse=True)
        return candidates

    def build_context(self, chunks: List[Dict], max_tokens: int = 3000) -> str:
        """Build context string from retrieved chunks."""
        context_parts = []
        total_len = 0

        for chunk in chunks:
            text = chunk["chunk_text"]
            chunk_len = len(text.split())
            if total_len + chunk_len > max_tokens:
                break
            context_parts.append(f"[Source: Document {chunk['document_id'][:8]}, Chunk {chunk['chunk_index']}]\n{text}")
            total_len += chunk_len

        return "\n\n---\n\n".join(context_parts)