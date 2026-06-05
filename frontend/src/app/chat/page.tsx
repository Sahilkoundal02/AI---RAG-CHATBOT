'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { isAuthenticated, getUser, clearAuth } from '@/lib/auth';
import { chatApi, authApi } from '@/lib/api';
import { ChatSession, Message, Document } from '@/types';
import ChatSidebar from '@/components/ChatSidebar';
import ChatInterface from '@/components/ChatInterface';
import toast from 'react-hot-toast';

export default function ChatPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const user = getUser();

  useEffect(() => {
    if (!isAuthenticated()) {
      router.replace('/login');
      return;
    }
    loadSessions();
  }, []);

  const loadSessions = async () => {
    try {
      const res = await chatApi.getSessions();
      setSessions(res.data.sessions);
    } catch (err) {
      toast.error('Failed to load sessions');
    }
  };

  const loadMessages = useCallback(async (sessionId: string) => {
    setLoading(true);
    setMessages([]);
    try {
      const res = await chatApi.getMessages(sessionId);
      setMessages(res.data.messages);
    } catch (err) {
      toast.error('Failed to load messages');
    } finally {
      setLoading(false);
    }
  }, []);

  const selectSession = useCallback(async (sessionId: string) => {
    setActiveSessionId(sessionId);
    await loadMessages(sessionId);
    setSelectedDocIds([]);
  }, [loadMessages]);

  const createNewSession = async (mode: 'general' | 'rag' = 'general') => {
    try {
      const res = await chatApi.createSession({ mode });
      const newSession = res.data.session;
      setSessions((prev) => [newSession, ...prev]);
      setActiveSessionId(newSession.id);
      setMessages([]);
      setSelectedDocIds([]);
    } catch (err) {
      toast.error('Failed to create session');
    }
  };

  const sendMessage = async (content: string) => {
    if (!activeSessionId || sendingMessage) return;

    const activeSession = sessions.find((s) => s.id === activeSessionId);
    const docIds = activeSession?.mode === 'rag' ? selectedDocIds : [];

    // Optimistically add user message
    const tempUserMsg: Message = {
      id: `temp-${Date.now()}`,
      session_id: activeSessionId,
      role: 'user',
      content,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);
    setSendingMessage(true);

    try {
      const res = await chatApi.sendMessage(activeSessionId, content, docIds);
      const { userMessage, assistantMessage } = res.data;
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempUserMsg.id),
        userMessage,
        assistantMessage,
      ]);

      // Update session in sidebar
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSessionId
            ? { ...s, last_message: content, updated_at: new Date().toISOString() }
            : s
        )
      );
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to send message');
      setMessages((prev) => prev.filter((m) => m.id !== tempUserMsg.id));
    } finally {
      setSendingMessage(false);
    }
  };

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {}
    clearAuth();
    router.push('/login');
  };

  const archiveSession = async (sessionId: string) => {
    try {
      await chatApi.archiveSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (activeSessionId === sessionId) {
        setActiveSessionId(null);
        setMessages([]);
      }
    } catch {
      toast.error('Failed to archive session');
    }
  };

  return (
    <div className="flex h-screen bg-gray-950 overflow-hidden">
      <ChatSidebar
        sessions={sessions}
        activeSessionId={activeSessionId}
        user={user}
        onSelectSession={selectSession}
        onNewSession={createNewSession}
        onArchiveSession={archiveSession}
        onLogout={handleLogout}
      />
      <ChatInterface
        session={sessions.find((s) => s.id === activeSessionId) || null}
        messages={messages}
        loading={loading}
        sendingMessage={sendingMessage}
        selectedDocIds={selectedDocIds}
        onSendMessage={sendMessage}
        onSelectDocs={setSelectedDocIds}
        onNewSession={createNewSession}
      />
    </div>
  );
}