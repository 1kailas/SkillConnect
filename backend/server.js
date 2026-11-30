import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import jwt from 'jsonwebtoken';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { connectDB, closeDB, getDB } from './database/sqlite.js';
import { sweepExpiredCertificates, migrateLegacyCertificateFiles } from './services/certificate.service.js';

// Load environment variables before anything else reads them
dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';

// JWT secret must be strong in production. Never silently fall back in prod.
if (!process.env.JWT_SECRET) {
  if (isProduction) {
    console.error('FATAL: JWT_SECRET must be set in production.');
    process.exit(1);
  }
  process.env.JWT_SECRET = 'skillconnect_development_only_secret_change_me_2026';
}

if (isProduction && process.env.JWT_SECRET.length < 32) {
  console.error('FATAL: JWT_SECRET must be at least 32 characters in production.');
  process.exit(1);
}

if (process.env.GROQ_API_KEY) {
  console.log(`🤖 Groq AI Engine active with model: ${process.env.GROQ_MODEL || 'openai/gpt-oss-20b'}`);
} else {
  console.log('ℹ️  GROQ_API_KEY is not set. Intelligent built-in AI fallbacks are active.');
}

if (isProduction && !process.env.SMTP_HOST) {
  console.warn('WARNING: SMTP_HOST is not set. Password reset emails will not be delivered.');
}

// Import routes
import authRoutes from './routes/auth.routes.js';
import workerRoutes from './routes/worker.routes.js';
import employerRoutes from './routes/employer.routes.js';
import jobRoutes from './routes/job.routes.js';
import certificateRoutes from './routes/certificate.routes.js';
import reviewRoutes from './routes/review.routes.js';
import adminRoutes from './routes/admin.routes.js';
import chatRoutes from './routes/chat.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import aiRoutes from './routes/ai.routes.js';
import contactRoutes from './routes/contact.routes.js';
import statsRoutes from './routes/stats.routes.js';
import hiringRoutes from './routes/hiring.routes.js';

// Import middleware
import { errorHandler, notFound } from './middleware/error.middleware.js';
import sanitizeRequest from './middleware/sanitize.middleware.js';
import User from './models/User.model.js';
import { Chat, Message } from './models/Chat.model.js';
import Hiring from './models/Hiring.model.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, 'uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const corsOrigin = (origin, callback) => {
  // Allow same-origin/server-to-server requests without an Origin header
  if (!origin || allowedOrigins.includes(origin)) {
    return callback(null, true);
  }
  return callback(null, false);
};

const app = express();
const httpServer = createServer(app);

if (isProduction || process.env.TRUST_PROXY) {
  app.set('trust proxy', parseInt(process.env.TRUST_PROXY, 10) || 1);
}

const io = new Server(httpServer, {
  cors: {
    origin: allowedOrigins,
    credentials: true
  },
  maxHttpBufferSize: 1e6,
  pingTimeout: 30000
});

// Security and platform middleware
app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'http:', 'https:', 'ws:', 'wss:'],
      fontSrc: ["'self'", 'https:', 'data:'],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"]
    }
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  hsts: isProduction ? {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  } : false,
  noSniff: true,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
}));

app.use(compression());
app.use(cors({
  origin: corsOrigin,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(sanitizeRequest);
app.use(morgan(isProduction ? 'combined' : 'dev', {
  skip: (req) => req.path === '/health' || req.path === '/api/health'
}));

// Serve uploaded files with safe defaults
app.use('/uploads/_private', (req, res) => res.status(404).json({ success: false, message: 'Not found' }));
app.use('/uploads', express.static(uploadsDir, {
  maxAge: isProduction ? '7d' : 0,
  dotfiles: 'deny',
  fallthrough: true,
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
  }
}));

// Rate limiting
const generalLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10) || (isProduction ? 300 : 1000),
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === 'PUT' && /^\/api\/hirings\/[^/]+\/location\/?$/.test(req.originalUrl.split('?')[0])
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_AUTH_MAX, 10) || (isProduction ? 20 : 100),
  message: 'Too many authentication attempts, please try again after 15 minutes.',
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true
});

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_AI_MAX, 10) || (isProduction ? 60 : 300),
  message: 'Too many AI requests, please slow down and try again shortly.',
  standardHeaders: true,
  legacyHeaders: false
});

const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_CONTACT_MAX, 10) || 10,
  message: 'Too many contact requests. Please try again later.',
  standardHeaders: true,
  legacyHeaders: false
});

app.use('/api/', generalLimiter);

// API Routes
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/workers', workerRoutes);
app.use('/api/employers', employerRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/certificates', certificateRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/ai', aiLimiter, aiRoutes);
app.use('/api/contact', contactLimiter, contactRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/hirings', hiringRoutes);

// Health check endpoint (verifies database connectivity)
app.get(['/health', '/api/health'], (req, res) => {
  try {
    getDB().prepare('SELECT 1 AS ok').get();
    res.status(200).json({
      status: 'success',
      database: 'SQLite',
      environment: process.env.NODE_ENV || 'development',
      uptime: Math.round(process.uptime()),
      message: 'SkillConnect Kerala API is running',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      database: 'SQLite',
      message: 'Database health check failed',
      timestamp: new Date().toISOString()
    });
  }
});

// 404 for unmatched routes
app.use(notFound);

// Central error handling
app.use(errorHandler);

// Socket.io authentication
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error('Authentication error: Token not provided'));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');

    if (!user || user.isActive === false) {
      return next(new Error('Authentication error: User not found'));
    }

    socket.user = user;
    next();
  } catch (error) {
    next(new Error('Authentication error: Invalid token'));
  }
});

const isSocketChatParticipant = async (chatId, userId) => {
  if (!chatId || typeof chatId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(chatId)) {
    return false;
  }
  const chat = await Chat.findById(chatId);
  if (!chat || !Array.isArray(chat.participants)) return false;
  return chat.participants.some((participant) => {
    const participantId = typeof participant === 'object' && participant !== null
      ? (participant._id || participant.id)
      : participant;
    return String(participantId) === String(userId);
  });
};

const isSocketHiringParticipant = async (hiringId, user) => {
  if (!hiringId || typeof hiringId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(hiringId)) {
    return false;
  }
  const hiring = await Hiring.findById(hiringId);
  if (!hiring) return false;
  if (user.role === 'admin') return true;
  const entityId = (entity) => typeof entity === 'object' && entity !== null
    ? String(entity._id || entity.id || '')
    : String(entity || '');
  const userId = String(user._id);
  return entityId(hiring.employer) === userId || entityId(hiring.worker) === userId;
};

io.on('connection', (socket) => {
  socket.join(`user:${socket.user._id}`);

  let messageWindowStart = Date.now();
  let messageCount = 0;

  socket.on('join-room', async (roomId, acknowledge) => {
    try {
      const allowed = await isSocketChatParticipant(roomId, socket.user._id);
      if (!allowed) {
        if (typeof acknowledge === 'function') {
          acknowledge({ success: false, message: 'Not authorized to join this room' });
        }
        return;
      }
      socket.join(roomId);
      if (typeof acknowledge === 'function') {
        acknowledge({ success: true });
      }
    } catch (error) {
      if (typeof acknowledge === 'function') {
        acknowledge({ success: false, message: 'Unable to join room' });
      }
    }
  });

  socket.on('join-hiring', async (hiringId, acknowledge) => {
    try {
      const allowed = await isSocketHiringParticipant(hiringId, socket.user);
      if (!allowed) {
        if (typeof acknowledge === 'function') {
          acknowledge({ success: false, message: 'Not authorized to join this hiring room' });
        }
        return;
      }
      socket.join(`hiring:${hiringId}`);
      if (typeof acknowledge === 'function') {
        acknowledge({ success: true, message: 'Joined hiring room' });
      }
    } catch (_error) {
      if (typeof acknowledge === 'function') {
        acknowledge({ success: false, message: 'Unable to join hiring room' });
      }
    }
  });

  socket.on('leave-hiring', (hiringId, acknowledge) => {
    if (hiringId && typeof hiringId === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(hiringId)) {
      socket.leave(`hiring:${hiringId}`);
    }
    if (typeof acknowledge === 'function') {
      acknowledge({ success: true, message: 'Left hiring room' });
    }
  });

  socket.on('send-message', async (data) => {
    // Basic abuse protection per connection
    if (Date.now() - messageWindowStart > 60000) {
      messageWindowStart = Date.now();
      messageCount = 0;
    }
    messageCount += 1;
    if (messageCount > 60) {
      socket.emit('message-error', { message: 'Message rate limit exceeded' });
      return;
    }

    const roomId = data?.roomId;
    if (!roomId || !socket.rooms.has(roomId)) {
      socket.emit('message-error', { message: 'Join the conversation before sending messages' });
      return;
    }
    if (typeof data?.text !== 'string' || !data.text.trim() || data.text.length > 5000) {
      socket.emit('message-error', { message: 'Invalid message payload' });
      return;
    }

    try {
      const chat = await Chat.findById(roomId);
      const isParticipant = chat && Array.isArray(chat.participants) && chat.participants.some((participant) => {
        const participantId = typeof participant === 'object' && participant !== null
          ? (participant._id || participant.id)
          : participant;
        return String(participantId) === String(socket.user._id);
      });

      if (!isParticipant) {
        socket.emit('message-error', { message: 'Not authorized to send messages in this conversation' });
        return;
      }

      const text = data.text.trim();
      const message = await Message.create({
        chat: roomId,
        sender: socket.user._id,
        text
      });

      chat.lastMessage = {
        text,
        sender: socket.user._id,
        timestamp: new Date()
      };

      if (!chat.unreadCount || typeof chat.unreadCount !== 'object') {
        chat.unreadCount = {};
      }
      chat.participants.forEach((participant) => {
        const participantId = typeof participant === 'object' && participant !== null
          ? String(participant._id || participant.id)
          : String(participant);
        if (participantId !== String(socket.user._id)) {
          if (typeof chat.unreadCount.get === 'function') {
            chat.unreadCount.set(participantId, (chat.unreadCount.get(participantId) || 0) + 1);
          } else {
            chat.unreadCount[participantId] = (chat.unreadCount[participantId] || 0) + 1;
          }
        }
      });
      await chat.save();
      await message.populate('sender', 'name avatar');

      io.to(roomId).emit('receive-message', message);
    } catch (error) {
      console.error('Socket message failed:', error);
      socket.emit('message-error', { message: 'Failed to send message' });
    }
  });

  socket.on('disconnect', () => {
    // Connection cleanup handled by Socket.IO
  });
});

// Make io accessible to route handlers
app.set('io', io);

const PORT = parseInt(process.env.PORT, 10) || 5000;
const HOST = process.env.HOST || '0.0.0.0';

const startServer = async () => {
  try {
    await connectDB();
    try {
      const migration = await migrateLegacyCertificateFiles();
      console.log(`Certificate legacy migration: scanned=${migration.scanned} moved=${migration.moved} missing=${migration.missingFiles} updated=${migration.recordsUpdated} errors=${migration.errors}`);
    } catch (error) {
      console.error('Certificate legacy migration failed:', error.message);
    }
    sweepExpiredCertificates().catch((error) => console.error('Certificate expiry sweep failed:', error.message));
    setInterval(() => sweepExpiredCertificates().catch((error) => console.error('Certificate expiry sweep failed:', error.message)), 6 * 60 * 60 * 1000).unref();
    httpServer.listen(PORT, HOST, () => {
      console.log(`🚀 SkillConnect Backend running in ${process.env.NODE_ENV || 'development'} mode on ${HOST}:${PORT}`);
    });
  } catch (error) {
    console.error('FATAL: Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

// HTTP server timeouts to mitigate slowloris attacks
httpServer.headersTimeout = 65000;
httpServer.requestTimeout = 60000;
httpServer.keepAliveTimeout = 65000;

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error(`Unhandled Rejection: ${err?.message || err}`);
  httpServer.close(() => process.exit(1));
});

process.on('uncaughtException', (err) => {
  console.error(`Uncaught Exception: ${err?.message || err}`);
  process.exit(1);
});

// Graceful shutdown
const gracefulShutdown = (signal) => {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  io.close();
  httpServer.close(async () => {
    try {
      closeDB();
      console.log('SQLite database connection closed.');
    } catch (err) {
      console.error('Error closing SQLite:', err);
    }
    process.exit(0);
  });
  setTimeout(() => {
    console.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000).unref();
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

export { app, httpServer, io };
export default app;
