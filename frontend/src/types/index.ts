export interface User {
  id: string;
  email: string;
  full_name?: string;
  created_at: string;
}

export interface ChatSession {
  id: string;
  title: string;
  mode: 'general' | 'rag';
  created_at: string;
  updated_at: string;
  last_message?: string;
  message_count?: number;
}

export interface Message {
  id: string;
  session_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  metadata?: {
    sources?: SourceChunk[];
    mode?: string;
    error?: boolean;
  };
  created_at: string;
}

export interface SourceChunk {
  document_id: string;
  chunk_index: number;
  text: string;
  score: number;
}

export interface Document {
  id: string;
  original_name: string;
  file_size: number;
  status: 'pending' | 'processing' | 'ready' | 'failed';
  chunk_count: number;
  created_at: string;
  session_id?: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
}

export interface ApiError {
  error: string;
  errors?: { msg: string; path: string }[];
}