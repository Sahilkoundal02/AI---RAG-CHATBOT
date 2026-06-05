from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    ollama_base_url: str = "http://localhost:11434"
    llm_model: str = "llama3.2:1b"
    embed_model: str = "nomic-embed-text"
    database_url: str
    upload_dir: str = "./uploads"
    chunk_size: int = 512
    chunk_overlap: int = 64
    top_k: int = 5
    service_secret: str = ""
    embed_dim: int = 768  # nomic-embed-text dimension

    class Config:
        env_file = ".env"
        case_sensitive = False


@lru_cache()
def get_settings() -> Settings:
    return Settings()