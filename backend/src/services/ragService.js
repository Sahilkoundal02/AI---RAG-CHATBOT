const fetch = require('node-fetch');
const FormData = require('form-data');
const fs = require('fs');
const config = require('../config/config');
const logger = require('../utils/logger');

const ragFetch = async (endpoint, options = {}) => {
  const url = `${config.ragService.url}${endpoint}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.ragService.timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'X-Service-Secret': config.ragService.secret,
        ...(options.headers || {}),
      },
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`RAG service error ${response.status}: ${body}`);
    }

    return response.json();
  } finally {
    clearTimeout(timeout);
  }
};

const ingestDocument = async ({ documentId, userId, filePath }) => {
  const form = new FormData();
  form.append('file', fs.createReadStream(filePath));
  form.append('document_id', documentId);
  form.append('user_id', userId);

  return ragFetch('/ingest', {
    method: 'POST',
    body: form,
    headers: form.getHeaders(),
  });
};

const queryRag = async ({ question, documentIds, userId, conversationHistory = [] }) => {
  return ragFetch('/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question,
      document_ids: documentIds,
      user_id: userId,
      conversation_history: conversationHistory,
    }),
  });
};

const queryGeneral = async ({ question, conversationHistory = [] }) => {
  return ragFetch('/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question,
      conversation_history: conversationHistory,
    }),
  });
};

const deleteDocument = async ({ documentId, userId }) => {
  return ragFetch(`/documents/${documentId}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: userId }),
  });
};

const healthCheck = async () => {
  return ragFetch('/health');
};

module.exports = { ingestDocument, queryRag, queryGeneral, deleteDocument, healthCheck };