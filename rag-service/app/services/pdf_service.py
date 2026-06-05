import fitz  # PyMuPDF
from pathlib import Path
import logging
import re

logger = logging.getLogger(__name__)


class PDFService:
    def extract_text(self, file_path: str) -> str:
        """Extract clean text from PDF."""
        path = Path(file_path)
        if not path.exists():
            raise FileNotFoundError(f"PDF not found: {file_path}")

        doc = fitz.open(str(path))
        pages_text = []

        for page_num, page in enumerate(doc):
            text = page.get_text("text")
            text = self._clean_text(text)
            if text.strip():
                pages_text.append(f"[Page {page_num + 1}]\n{text}")

        doc.close()
        full_text = "\n\n".join(pages_text)
        logger.info(f"Extracted {len(full_text)} chars from {path.name}")
        return full_text

    def _clean_text(self, text: str) -> str:
        """Clean extracted text."""
        # Remove excessive whitespace
        text = re.sub(r'\n{3,}', '\n\n', text)
        # Remove hyphenation at line breaks
        text = re.sub(r'(\w)-\n(\w)', r'\1\2', text)
        # Normalize spaces
        text = re.sub(r'[ \t]{2,}', ' ', text)
        return text.strip()

    def get_metadata(self, file_path: str) -> dict:
        """Extract PDF metadata."""
        doc = fitz.open(file_path)
        meta = doc.metadata or {}
        page_count = len(doc)
        doc.close()
        return {
            "title": meta.get("title", ""),
            "author": meta.get("author", ""),
            "page_count": page_count,
        }