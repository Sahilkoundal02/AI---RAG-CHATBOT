'use client';

import { useState, useEffect, useRef } from 'react';
import { Upload, FileText, Trash2, CheckCircle, Clock, AlertCircle, Loader } from 'lucide-react';
import { documentApi } from '@/lib/api';
import { Document } from '@/types';
import toast from 'react-hot-toast';
import clsx from 'clsx';

interface Props {
  sessionId: string;
  selectedDocIds: string[];
  onSelectDocs: (ids: string[]) => void;
}

const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const StatusIcon = ({ status }: { status: Document['status'] }) => {
  switch (status) {
    case 'ready': return <CheckCircle size={14} className="text-green-400" />;
    case 'processing': return <Loader size={14} className="text-sky-400 animate-spin" />;
    case 'pending': return <Clock size={14} className="text-yellow-400" />;
    case 'failed': return <AlertCircle size={14} className="text-red-400" />;
  }
};

export default function FileUpload({ sessionId, selectedDocIds, onSelectDocs }: Props) {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    loadDocuments();
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [sessionId]);

  useEffect(() => {
    const hasProcessing = documents.some((d) => d.status === 'pending' || d.status === 'processing');
    if (hasProcessing) {
      pollRef.current = setInterval(loadDocuments, 3000);
    } else {
      if (pollRef.current) clearInterval(pollRef.current);
    }
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [documents]);

  const loadDocuments = async () => {
    try {
      const res = await documentApi.getDocuments();
      const sessionDocs = res.data.documents.filter(
        (d: Document) => d.session_id === sessionId
      );
      setDocuments(sessionDocs);
    } catch {}
  };

  const handleUpload = async (file: File) => {
    if (!file.type.includes('pdf')) {
      toast.error('Only PDF files are supported');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File must be under 10MB');
      return;
    }

    setUploading(true);
    try {
      await documentApi.uploadDocument(file, sessionId);
      toast.success('PDF uploaded! Processing...');
      await loadDocuments();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleUpload(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleUpload(file);
  };

  const toggleDoc = (docId: string) => {
    const doc = documents.find((d) => d.id === docId);
    if (doc?.status !== 'ready') return;
    
    if (selectedDocIds.includes(docId)) {
      onSelectDocs(selectedDocIds.filter((id) => id !== docId));
    } else {
      onSelectDocs([...selectedDocIds, docId]);
    }
  };

  const handleDelete = async (e: React.MouseEvent, docId: string) => {
    e.stopPropagation();
    try {
      await documentApi.deleteDocument(docId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      onSelectDocs(selectedDocIds.filter((id) => id !== docId));
      toast.success('Document removed');
    } catch {
      toast.error('Failed to delete document');
    }
  };

  return (
    <div className="space-y-3">
      {/* Drop Zone */}
      <div
        className={clsx(
          'border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all',
          dragging ? 'border-sky-500 bg-sky-900/20' : 'border-gray-700 hover:border-gray-500'
        )}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => !uploading && fileInputRef.current?.click()}
      >
        <input ref={fileInputRef} type="file" accept=".pdf" className="hidden" onChange={handleFileChange} />
        {uploading ? (
          <div className="flex items-center justify-center gap-2 text-sky-400 text-sm">
            <Loader size={16} className="animate-spin" />
            Uploading...
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2 text-gray-500 text-sm">
            <Upload size={16} />
            Drop PDF or click to upload (max 10MB)
          </div>
        )}
      </div>

      {/* Documents List */}
      {documents.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs text-gray-500 px-1">Click a ready document to select for Q&A:</p>
          {documents.map((doc) => (
            <div
              key={doc.id}
              onClick={() => toggleDoc(doc.id)}
              className={clsx(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all',
                doc.status === 'ready' && 'cursor-pointer',
                selectedDocIds.includes(doc.id)
                  ? 'border-sky-500 bg-sky-900/20'
                  : 'border-gray-700 bg-gray-800 hover:border-gray-600'
              )}
            >
              <FileText size={14} className="text-gray-400 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-200 truncate">{doc.original_name}</p>
                <p className="text-xs text-gray-600">
                  {formatSize(doc.file_size)}
                  {doc.chunk_count > 0 && ` · ${doc.chunk_count} chunks`}
                </p>
              </div>
              <StatusIcon status={doc.status} />
              <button
                onClick={(e) => handleDelete(e, doc.id)}
                className="text-gray-600 hover:text-red-400 transition-colors"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}