'use client';

import { useState } from 'react';
import { Plus, MessageSquare, Trash2, LogOut, FileText, User, ChevronDown } from 'lucide-react';
import { ChatSession, User as UserType } from '@/types';
import clsx from 'clsx';

interface Props {
  sessions: ChatSession[];
  activeSessionId: string | null;
  user: UserType | null;
  onSelectSession: (id: string) => void;
  onNewSession: (mode: 'general' | 'rag') => void;
  onArchiveSession: (id: string) => void;
  onLogout: () => void;
}

export default function ChatSidebar({
  sessions,
  activeSessionId,
  user,
  onSelectSession,
  onNewSession,
  onArchiveSession,
  onLogout,
}: Props) {
  const [showNewMenu, setShowNewMenu] = useState(false);
  const [hoveredSession, setHoveredSession] = useState<string | null>(null);

  return (
    <div className="w-64 flex-shrink-0 flex flex-col bg-gray-900 border-r border-gray-800 h-full">
      {/* Header */}
      <div className="p-4 border-b border-gray-800">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-2xl">🤖</span>
          <span className="font-semibold text-white text-lg">RAGBot</span>
        </div>

        {/* New Chat Button */}
        <div className="relative">
          <button
            onClick={() => setShowNewMenu(!showNewMenu)}
            className="flex items-center gap-2 w-full btn-primary text-sm"
          >
            <Plus size={16} />
            New Chat
            <ChevronDown size={14} className="ml-auto" />
          </button>

          {showNewMenu && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-gray-800 border border-gray-700 rounded-lg overflow-hidden z-10 shadow-xl">
              <button
                onClick={() => { onNewSession('general'); setShowNewMenu(false); }}
                className="flex items-center gap-2 w-full px-3 py-2.5 text-sm text-gray-300 hover:bg-gray-700"
              >
                <MessageSquare size={14} />
                General Chat
              </button>
              <button
                onClick={() => { onNewSession('rag'); setShowNewMenu(false); }}
                className="flex items-center gap-2 w-full px-3 py-2.5 text-sm text-gray-300 hover:bg-gray-700"
              >
                <FileText size={14} />
                Document Q&A
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Sessions List */}
      <div className="flex-1 overflow-y-auto py-2">
        {sessions.length === 0 ? (
          <div className="text-center text-gray-600 text-sm p-6">
            <MessageSquare size={32} className="mx-auto mb-2 opacity-30" />
            <p>No chats yet</p>
            <p className="text-xs mt-1">Start a new conversation</p>
          </div>
        ) : (
          sessions.map((session) => (
            <div
              key={session.id}
              className={clsx(
                'group flex items-center gap-2 px-3 py-2.5 mx-2 rounded-lg cursor-pointer transition-colors',
                activeSessionId === session.id
                  ? 'bg-gray-700 text-white'
                  : 'text-gray-400 hover:bg-gray-800 hover:text-gray-200'
              )}
              onClick={() => onSelectSession(session.id)}
              onMouseEnter={() => setHoveredSession(session.id)}
              onMouseLeave={() => setHoveredSession(null)}
            >
              {session.mode === 'rag' ? (
                <FileText size={14} className="flex-shrink-0 text-sky-400" />
              ) : (
                <MessageSquare size={14} className="flex-shrink-0" />
              )}
              <span className="flex-1 text-sm truncate">{session.title}</span>
              {hoveredSession === session.id && (
                <button
                  onClick={(e) => { e.stopPropagation(); onArchiveSession(session.id); }}
                  className="text-gray-500 hover:text-red-400 transition-colors"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {/* User Footer */}
      <div className="p-3 border-t border-gray-800">
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="w-7 h-7 bg-sky-600 rounded-full flex items-center justify-center flex-shrink-0">
            <User size={14} className="text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-white truncate">{user?.full_name || user?.email}</p>
            <p className="text-xs text-gray-500 truncate">{user?.email}</p>
          </div>
          <button onClick={onLogout} className="text-gray-500 hover:text-gray-300 transition-colors">
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}