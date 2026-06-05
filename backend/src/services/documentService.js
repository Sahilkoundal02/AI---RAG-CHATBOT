const path = require('path');
const fs = require('fs').promises;
const { Document } = require('../models');
const ragService = require('./ragService');
const config = require('../config/config');
const logger = require('../utils/logger');

const processUpload = async (userId, sessionId, file) => {
  const doc = await Document.create({
    userId,
    sessionId,
    filename: file.filename,
    originalName: file.originalname,
    fileSize: file.size,
    filePath: file.path,
    mimeType: file.mimetype,
  });

  // Kick off async processing (fire and forget)
  processDocumentAsync(doc.id, userId, file.path).catch((err) => {
    logger.error('Async document processing failed', { docId: doc.id, error: err.message });
  });

  return doc;
};

const processDocumentAsync = async (documentId, userId, filePath) => {
  try {
    await Document.updateStatus(documentId, 'processing');

    const result = await ragService.ingestDocument({
      documentId,
      userId,
      filePath,
    });

    await Document.updateStatus(documentId, 'ready', {
      chunkCount: result.chunk_count,
    });

    logger.info('Document processed successfully', { documentId, chunks: result.chunk_count });
  } catch (error) {
    logger.error('Document processing error', { documentId, error: error.message });
    await Document.updateStatus(documentId, 'failed', {
      errorMessage: error.message,
    });
  }
};

const getUserDocuments = async (userId) => {
  return Document.findByUser(userId);
};

const getDocument = async (documentId, userId) => {
  const doc = await Document.findById(documentId, userId);
  if (!doc) {
    const err = new Error('Document not found');
    err.status = 404;
    throw err;
  }
  return doc;
};

const deleteDocument = async (documentId, userId) => {
  const doc = await Document.findById(documentId, userId);
  if (!doc) {
    const err = new Error('Document not found');
    err.status = 404;
    throw err;
  }

  // Delete from disk
  try {
    await fs.unlink(doc.file_path);
  } catch (e) {
    logger.warn('Could not delete file from disk', { filePath: doc.file_path });
  }

  // Notify RAG service to clean up embeddings
  try {
    await ragService.deleteDocument({ documentId, userId });
  } catch (e) {
    logger.warn('Could not delete document embeddings', { documentId });
  }

  // Soft-delete from DB by marking failed
  await Document.updateStatus(documentId, 'failed', { errorMessage: 'Deleted by user' });
};

module.exports = { processUpload, getUserDocuments, getDocument, deleteDocument };