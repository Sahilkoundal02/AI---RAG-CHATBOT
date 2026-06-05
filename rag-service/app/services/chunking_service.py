import re
from typing import List, Dict, Any
import logging

logger = logging.getLogger(__name__)


class Chunk:
    def __init__(self, text: str, index: int, chunk_type: str, metadata: Dict = None):
        self.text = text
        self.index = index
        self.chunk_type = chunk_type
        self.metadata = metadata or {}


class ChunkingService:
    def __init__(self, chunk_size: int = 512, chunk_overlap: int = 64):
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap

    def chunk_fixed(self, text: str) -> List[Chunk]:
        """Fixed-size character chunking with overlap."""
        chunks = []
        words = text.split()
        current_chunk = []
        current_len = 0
        chunk_idx = 0

        for word in words:
            word_len = len(word) + 1  # +1 for space
            if current_len + word_len > self.chunk_size and current_chunk:
                chunk_text = " ".join(current_chunk)
                chunks.append(Chunk(
                    text=chunk_text,
                    index=chunk_idx,
                    chunk_type="fixed",
                    metadata={"char_count": len(chunk_text)}
                ))
                chunk_idx += 1

                # Overlap: keep last N words
                overlap_words = self._get_overlap_words(current_chunk)
                current_chunk = overlap_words + [word]
                current_len = sum(len(w) + 1 for w in current_chunk)
            else:
                current_chunk.append(word)
                current_len += word_len

        if current_chunk:
            chunk_text = " ".join(current_chunk)
            chunks.append(Chunk(
                text=chunk_text,
                index=chunk_idx,
                chunk_type="fixed",
                metadata={"char_count": len(chunk_text)}
            ))

        logger.debug(f"Fixed chunking: {len(chunks)} chunks")
        return chunks

    def chunk_semantic(self, text: str) -> List[Chunk]:
        """Semantic chunking based on sentence boundaries and paragraph structure."""
        # Split into paragraphs first
        paragraphs = re.split(r'\n\n+', text)
        chunks = []
        chunk_idx = 0
        current_sentences = []
        current_len = 0

        for para in paragraphs:
            sentences = self._split_sentences(para.strip())
            for sentence in sentences:
                sentence = sentence.strip()
                if not sentence:
                    continue

                s_len = len(sentence) + 1
                if current_len + s_len > self.chunk_size and current_sentences:
                    chunk_text = " ".join(current_sentences)
                    chunks.append(Chunk(
                        text=chunk_text,
                        index=chunk_idx,
                        chunk_type="semantic",
                        metadata={"sentence_count": len(current_sentences)}
                    ))
                    chunk_idx += 1

                    # Semantic overlap: keep last sentence
                    overlap = current_sentences[-1:] if current_sentences else []
                    current_sentences = overlap + [sentence]
                    current_len = sum(len(s) + 1 for s in current_sentences)
                else:
                    current_sentences.append(sentence)
                    current_len += s_len

            # Paragraph boundary: try to flush if getting large
            if current_len > self.chunk_size * 0.8 and current_sentences:
                chunk_text = " ".join(current_sentences)
                chunks.append(Chunk(
                    text=chunk_text,
                    index=chunk_idx,
                    chunk_type="semantic",
                    metadata={"sentence_count": len(current_sentences)}
                ))
                chunk_idx += 1
                current_sentences = []
                current_len = 0

        if current_sentences:
            chunk_text = " ".join(current_sentences)
            chunks.append(Chunk(
                text=chunk_text,
                index=chunk_idx,
                chunk_type="semantic",
                metadata={"sentence_count": len(current_sentences)}
            ))

        logger.debug(f"Semantic chunking: {len(chunks)} chunks")
        return chunks

    def chunk_dual(self, text: str) -> List[Chunk]:
        """Apply both chunking strategies and deduplicate."""
        fixed_chunks = self.chunk_fixed(text)
        semantic_chunks = self.chunk_semantic(text)

        # Combine both, re-index
        all_chunks = []
        seen_texts = set()

        for chunk in fixed_chunks + semantic_chunks:
            normalized = " ".join(chunk.text.lower().split())
            if normalized not in seen_texts and len(chunk.text.strip()) > 50:
                seen_texts.add(normalized)
                all_chunks.append(chunk)

        # Re-index
        for i, chunk in enumerate(all_chunks):
            chunk.index = i

        logger.info(f"Dual chunking: {len(fixed_chunks)} fixed + {len(semantic_chunks)} semantic = {len(all_chunks)} unique")
        return all_chunks

    def _get_overlap_words(self, words: List[str]) -> List[str]:
        """Get overlap words from end of current chunk."""
        overlap_len = 0
        overlap_words = []
        for word in reversed(words):
            if overlap_len + len(word) + 1 > self.chunk_overlap:
                break
            overlap_words.insert(0, word)
            overlap_len += len(word) + 1
        return overlap_words

    def _split_sentences(self, text: str) -> List[str]:
        """Split text into sentences."""
        sentence_endings = re.compile(r'(?<=[.!?])\s+(?=[A-Z])')
        return sentence_endings.split(text)