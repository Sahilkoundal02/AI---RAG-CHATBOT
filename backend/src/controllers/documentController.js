const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const documentService = require('../services/documentService');
const config = require('../config/config');
const fs = require('fs').promises;

const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const dir = path.join(config.upload.dir, req.user.id);
    await fs.mkdir(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (config.upload.allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only PDF files are allowed'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: config.upload.maxFileSize },
});

const uploadMiddleware = upload.single('file');

const uploadDocument = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file provided' });
  }

  const { sessionId } = req.body;
  const doc = await documentService.processUpload(req.user.id, sessionId, req.file);

  res.status(201).json({
    document: {
      id: doc.id,
      originalName: doc.original_name,
      fileSize: doc.file_size,
      status: doc.status,
      createdAt: doc.created_at,
    },
    message: 'Document uploaded and processing started',
  });
};

const getDocuments = async (req, res) => {
  const documents = await documentService.getUserDocuments(req.user.id);
  res.json({ documents });
};

const getDocument = async (req, res) => {
  const doc = await documentService.getDocument(req.params.documentId, req.user.id);
  res.json({ document: doc });
};

const deleteDocument = async (req, res) => {
  await documentService.deleteDocument(req.params.documentId, req.user.id);
  res.json({ message: 'Document deleted' });
};

module.exports = {
  upload,
  uploadMiddleware,
  uploadDocument,
  getDocuments,
  getDocument,
  deleteDocument,
};