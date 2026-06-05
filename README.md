# 🤖 AI RAG Chatbot Platform

Production-grade AI chatbot with RAG (Retrieval-Augmented Generation) for PDF Q&A.

## 🏗️ Architecture

- **Backend**: Node.js + Express + PostgreSQL + Redis
- **RAG Service**: Python FastAPI + Ollama + pgvector
- **Frontend**: Next.js 14 + Tailwind CSS
- **LLM**: Llama 3.2 1B (via Ollama - lightweight, runs on CPU)
- **Embeddings**: nomic-embed-text (768-dim via Ollama)
- **Vector DB**: pgvector (PostgreSQL extension)

## 🚀 Quick Start

### Prerequisites
- Docker + Docker Compose
- 4GB+ RAM (8GB recommended for LLM)

### 1. Clone & Configure
```bash
git clone <repo>
cd ai-rag-chatbot
cp .env.example .env
# Edit .env with your secrets
```

### 2. Start Everything
```bash
docker-compose up -d
```

### 3. Wait for Model Download
```bash
# Check Ollama init progress (downloads llama3.2:1b + nomic-embed-text)
docker-compose logs -f ollama-init
```

### 4. Access
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:3001
- **RAG Service**: http://localhost:8000
- **Health Check**: http://localhost:3001/health


## 📖 API Reference

### Auth
- `POST /api/auth/signup` - Create account
- `POST /api/auth/login` - Login
- `POST /api/auth/refresh` - Refresh token
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Current user

### Chat
- `GET /api/chat/sessions` - List sessions
- `POST /api/chat/sessions` - Create session
- `GET /api/chat/sessions/:id/messages` - Get messages
- `POST /api/chat/sessions/:id/messages` - Send message

### Documents
- `GET /api/documents` - List documents
- `POST /api/documents` - Upload PDF
- `DELETE /api/documents/:id` - Delete document

## 🧠 RAG Flow

1. Upload PDF → Node backend saves file
2. Node backend calls RAG service `/ingest`
3. RAG service:
   - Extracts text (PyMuPDF)
   - Dual chunking (fixed + semantic)
   - Embeds chunks (nomic-embed-text via Ollama)
   - Stores in pgvector
4. User asks question in RAG mode session
5. RAG service:
   - Embeds query
   - Hybrid search (vector + BM25 keyword)
   - RRF fusion + BM25 reranking
   - Builds context
   - LLM generates answer (llama3.2:1b)
6. Answer + sources returned to user

## 🐳 Production Deployment

### Render
```bash
# Deploy each service separately on Render
# Use managed PostgreSQL with pgvector
# Add Redis instance
# Set env vars in Render dashboard
```

### Custom Server
```bash
# Production startup
docker-compose -f docker-compose.yml up -d --build

# Scale backend
docker-compose up -d --scale backend=3
```

## 🔧 Development

```bash
# Backend only
cd backend && npm install && npm run dev

# RAG service only  
cd rag-service && pip install -r requirements.txt && uvicorn app.main:app --reload

# Frontend only
cd frontend && npm install && npm run dev
```

## ⚠️ Notes

- First startup takes 5-10 min for Ollama to download models
- GPU support auto-detected in docker-compose (remove deploy section if no GPU)
- Default rate limits: 60 req/min general, 10 req/15min auth, 30 req/min chat
- Max PDF size: 10MB (configurable via `MAX_FILE_SIZE`)