import httpx
import logging
from typing import List, Dict
from tenacity import retry, stop_after_attempt, wait_exponential

logger = logging.getLogger(__name__)


class LLMService:
    def __init__(self, base_url: str, model: str):
        self.base_url = base_url.rstrip('/')
        self.model = model
        self.client = httpx.AsyncClient(timeout=120.0)

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
    async def generate(
        self,
        prompt: str,
        system_prompt: str = "",
        max_tokens: int = 1024,
        temperature: float = 0.7,
    ) -> str:
        """Generate response from Ollama LLM."""
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})

        response = await self.client.post(
            f"{self.base_url}/api/chat",
            json={
                "model": self.model,
                "messages": messages,
                "stream": False,
                "options": {
                    "num_predict": max_tokens,
                    "temperature": temperature,
                },
            },
        )
        response.raise_for_status()
        data = response.json()
        return data["message"]["content"]

    async def generate_with_history(
        self,
        question: str,
        conversation_history: List[Dict],
        system_prompt: str = "",
        max_tokens: int = 1024,
    ) -> str:
        """Generate response with conversation history."""
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})

        for msg in conversation_history[-6:]:  # Last 6 messages for context
            messages.append({"role": msg["role"], "content": msg["content"]})

        messages.append({"role": "user", "content": question})

        response = await self.client.post(
            f"{self.base_url}/api/chat",
            json={
                "model": self.model,
                "messages": messages,
                "stream": False,
                "options": {
                    "num_predict": max_tokens,
                    "temperature": 0.7,
                },
            },
        )
        response.raise_for_status()
        data = response.json()
        return data["message"]["content"]

    async def check_availability(self) -> Dict:
        """Check Ollama service and model availability."""
        response = await self.client.get(f"{self.base_url}/api/tags")
        response.raise_for_status()
        data = response.json()
        models = [m["name"] for m in data.get("models", [])]
        return {
            "available": True,
            "models": models,
            "target_model_loaded": self.model in models or any(
                self.model.split(":")[0] in m for m in models
            ),
        }

    async def close(self):
        await self.client.aclose()

    def build_rag_system_prompt(self) -> str:
        return """You are a helpful AI assistant that answers questions based on provided document context.

Instructions:
- Answer questions using ONLY the information from the provided context
- If the context doesn't contain enough information, say so clearly
- Be concise and accurate
- If you quote from the context, indicate which source you're referencing
- Do not make up information not present in the context"""

    def build_general_system_prompt(self) -> str:
        return """You are a helpful, knowledgeable AI assistant. 
        
Instructions:
- Provide accurate, helpful, and concise responses
- Be honest about uncertainty
- If you don't know something, say so
- Be conversational and friendly"""