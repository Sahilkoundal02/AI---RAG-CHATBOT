'use client';

import { useState, useRef, useEffect } from 'react';
import { Send, FileText, Upload, MessageSquare } from 'lucide-react';
import { ChatSession, Message } from '@/types';
import MessageBubble from './MessageBubble';
import FileUpload from './FileUpload';
import clsx from 'clsx';

interface Props {
  session: ChatSession | null;
  messages: Message[];
  loading: boolean;
  sendingMessage: boolean;
  selectedDocIds: string[];
  onSendMessage: (content: string) => void;
  onSelectDocs: (ids: string[]) => void;
  onNewSession: (mode: 'general' | 'rag') => void;
}

export default function ChatInterface({
  session,
  messages,
  loading,
  sendingMessage,
  selectedDocIds,
  onSendMessage,
  onSelectDocs,
  onNewSession,
}: Props) {
  const [input, setInput] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || sendingMessage || !session) return;
    setInput('');
    onSendMessage(trimmed);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 200)}px`;
  };

  if (!session) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-950">
        <div className="text-center max-w-md px-4">
          <div className="text-6xl mb-6">🤖</div>
          <h2 className="text-2xl font-bold text-white mb-3">Welcome to RAGBot</h2>
          <p className="text-gray-400 mb-8 leading-relaxed">
            Chat with AI or upload PDFs to ask questions about your documents using RAG technology.
          </p>
          <div className="flex gap-3 justify-center flex-wrap">
            <button
              onClick={() => onNewSession('general')}
              className="btn-primary flex items-center gap-2"
            >
              <MessageSquare size={16} />
              Start Chat
            </button>
            <button
              onClick={() => onNewSession('rag')}
              className="flex items-center gap-2 bg-gray-800 hover:bg-gray-700 text-white px-4 py-2 rounded-lg transition-colors"
            >
              <FileText size={16} />
              Document Q&A
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-gray-950 min-w-0">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 bg-gray-900">
        <div className="flex items-center gap-3">
          {session.mode === 'rag' ? (
            <FileText size={18} className="text-sky-400" />
          ) : (
            <MessageSquare size={18} className="text-gray-400" />
          )}
          <div>
            <h2 className="font-medium text-white text-sm">{session.title}</h2>
            <p className="text-xs text-gray-500">
              {session.mode === 'rag' ? 'Document Q&A Mode' : 'General Chat Mode'}
            </p>
          </div>
        </div>
        {session.mode === 'rag' && (
          <button
            onClick={() => setShowUpload(!showUpload)}
            className={clsx(
              'flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors',
              showUpload
                ? 'bg-sky-600 text-white'
                : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
            )}
          >
            <Upload size={14} />
            Upload PDF
          </button>
        )}
      </div>

      {/* File Upload Panel */}
      {showUpload && session.mode === 'rag' && (
        <div className="border-b border-gray-800 bg-gray-900 p-4">
          <FileUpload
            sessionId={session.id}
            selectedDocIds={selectedDocIds}
            onSelectDocs={onSelectDocs}
          />
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto py-6 px-4 space-y-2">
        {loading ? (
          <div className="flex justify-center">
            <div className="animate-spin h-6 w-6 border-2 border-sky-500 border-t-transparent rounded-full" />
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center text-gray-600 mt-16">
            <p className="text-lg mb-2">
              {session.mode === 'rag' ? '📄 Upload a PDF and start asking questions' : '💬 Send a message to start chatting'}
            </p>
            <p className="text-sm text-gray-700">
              {session.mode === 'rag'
                ? 'Click "Upload PDF" above to add your documents'
                : 'Ask me anything!'}
            </p>
          </div>
        ) : (
          messages.map((msg) => <MessageBubble key={msg.id} message={msg} />)
        )}

        {sendingMessage && (
          <div className="flex gap-3 px-4">
            <div className="w-7 h-7 rounded-full bg-sky-600 flex items-center justify-center flex-shrink-0 mt-1">
              <span className="text-xs">🤖</span>
            </div>
            <div className="bg-gray-800 rounded-2xl rounded-tl-sm px-4 py-3">
              <div className="flex gap-1">
                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="px-4 pb-6 pt-2 bg-gray-950">
        {session.mode === 'rag' && selectedDocIds.length > 0 && (
          <div className="flex items-center gap-2 mb-2 px-2">
            <FileText size={12} className="text-sky-400" />
            <span className="text-xs text-sky-400">
              {selectedDocIds.length} document{selectedDocIds.length > 1 ? 's' : ''} selected
            </span>
          </div>
        )}
        <div className="flex items-end gap-3 bg-gray-800 rounded-2xl border border-gray-700 px-4 py-3">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={handleTextareaChange}
            onKeyDown={handleKeyDown}
            placeholder={
              session.mode === 'rag' && selectedDocIds.length === 0
                ? 'Upload and select documents first...'
                : 'Type a message... (Enter to send, Shift+Enter for newline)'
            }
            disabled={session.mode === 'rag' && selectedDocIds.length === 0}
            rows={1}
            className="flex-1 bg-transparent text-gray-100 placeholder-gray-600 resize-none focus:outline-none text-sm leading-relaxed disabled:opacity-40"
            style={{ minHeight: '24px', maxHeight: '200px' }}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || sendingMessage || (session.mode === 'rag' && selectedDocIds.length === 0)}
            className="flex-shrink-0 w-8 h-8 bg-sky-600 hover:bg-sky-700 disabled:bg-gray-700 disabled:opacity-50 rounded-lg flex items-center justify-center transition-colors"
          >
            <Send size={14} className="text-white" />
          </button>
        </div>
        <p className="text-center text-gray-700 text-xs mt-2">
          AI can make mistakes. Verify important information.
        </p>
      </div>
    </div>
  );
}