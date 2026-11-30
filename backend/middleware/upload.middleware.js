import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Store uploads next to the backend source, independent of the process cwd
export const uploadDir = path.resolve(__dirname, '../uploads');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Sanitize filename to prevent directory traversal
    const sanitizedName = path.basename(file.originalname).replace(/[^a-zA-Z0-9.-]/g, '_');
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(sanitizedName).toLowerCase();
    const name = path.basename(sanitizedName, path.extname(sanitizedName));
    cb(null, `${file.fieldname}-${uniqueSuffix}-${name}${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];

  const allowedExtensions = /\.(jpeg|jpg|png|pdf|doc|docx)$/i;

  if (allowedMimeTypes.includes(file.mimetype) && allowedExtensions.test(file.originalname)) {
    return cb(null, true);
  }

  const error = new Error('Invalid file type. Only images (JPEG, PNG), PDFs, and documents (DOC, DOCX) are allowed');
  error.statusCode = 400;
  cb(error);
};

export const certificateUploadDir = path.resolve(uploadDir, '_private', 'certificates');
if (!fs.existsSync(certificateUploadDir)) {
  fs.mkdirSync(certificateUploadDir, { recursive: true });
}

const certificateStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, certificateUploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `certificate-${uniqueSuffix}${ext}`);
  }
});

const certificateFileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
  if (allowedMimeTypes.includes(file.mimetype) && /\.(jpeg|jpg|png|pdf)$/i.test(file.originalname)) {
    return cb(null, true);
  }
  const error = new Error('Invalid certificate file type. Only JPEG, PNG, and PDF files are allowed');
  error.statusCode = 400;
  cb(error);
};

export const certificateUpload = multer({
  storage: certificateStorage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: certificateFileFilter
});

export const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 5
  },
  fileFilter
});

export default upload;
