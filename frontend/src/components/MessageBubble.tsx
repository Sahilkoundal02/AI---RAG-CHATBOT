'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Message } from '@/types';
import { User, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import clsx from 'clsx';

interface Props {
  message: Message;
}

export default function MessageBubble({ message }: Props) {
  const [showSources, setShowSources] = useState(false);
  const isUser = message.role === 'user';
  const sources = message.metadata?.sources;

  return (
    <div className={clsx('flex gap-3 px-4 py-2', isUser && 'flex-row-reverse')}>
      {/* Avatar */}
      <div
        className={clsx(
          'w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-1',
          isUser ? 'bg-gray-700' : 'bg-sky-600'
        )}
      >
        {isUser ? (
          <User size={14} className="text-gray-300" />
        ) : (
          <span className="text-xs">🤖</span>
        )}
      </div>

      {/* Bubble */}
      <div className={clsx('max-w-[75%] min-w-0', isUser && 'items-end flex flex-col')}>
        <div
          className={clsx(
            'rounded-2xl px-4 py-3 text-sm leading-relaxed',
            isUser
              ? 'bg-sky-600 text-white rounded-tr-sm'
              : 'bg-gray-800 text-gray-100 rounded-tl-sm'
          )}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap">{message.content}</p>
          ) : (
            <div className="prose prose-invert prose-sm max-w-none">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  code({ node, inline, className, children, ...props }: any) {
                    return inline ? (
                      <code className="bg-gray-700 rounded px-1 py-0.5 text-xs" {...props}>
                        {children}
                      </code>
                    ) : (
                      <pre className="bg-gray-900 rounded-lg p-3 overflow-x-auto my-2">
                        <code className="text-xs text-gray-300" {...props}>
                          {children}
                        </code>
                      </pre>
                    );
                  },
                  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                  ul: ({ children }) => <ul className="list-disc list-inside mb-2">{children}</ul>,
                  ol: ({ children }) => <ol className="list-decimal list-inside mb-2">{children}</ol>,
                  li: ({ children }) => <li className="mb-1">{children}</li>,
                }}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          )}
        </div>

        {/* Sources */}
        {!isUser && sources && sources.length > 0 && (
          <div className="mt-2 w-full max-w-full">
            <button
              onClick={() => setShowSources(!showSources)}
              className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300 transition-colors"
            >
              {showSources ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              {sources.length} source{sources.length > 1 ? 's' : ''}
            </button>
            {showSources && (
              <div className="mt-2 space-y-2">
                {sources.map((src, i) => (
                  <div key={i} className="bg-gray-900 border border-gray-700 rounded-lg p-3 text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-gray-500">
                        Doc {src.document_id.slice(0, 8)} · Chunk {src.chunk_index}
                      </span>
                      <span className="text-sky-400">{(src.score * 100).toFixed(0)}%</span>
                    </div>
                    <p className="text-gray-400 leading-relaxed line-clamp-3">{src.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Timestamp */}
        <span className="text-xs text-gray-700 mt-1 px-1">
          {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
    </div>
  );
}