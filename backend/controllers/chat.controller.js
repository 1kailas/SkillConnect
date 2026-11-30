import { Chat, Message } from '../models/Chat.model.js';
import User from '../models/User.model.js';
import aiService from '../services/ai.service.js';
import { sanitizeInput } from '../utils/sanitize.js';

const isUserParticipant = (chat, userId) => {
  if (!chat || !Array.isArray(chat.participants)) return false;
  return chat.participants.some(p => {
    const pId = typeof p === 'object' && p !== null ? (p._id || p.id) : p;
    return String(pId) === String(userId);
  });
};

// @desc    Get all chats for user
// @route   GET /api/chat
// @access  Private
export const getChats = async (req, res, next) => {
  try {
    const chats = await Chat.find({
      participants: req.user._id,
      isActive: true
    })
      .populate('participants', 'name avatar role')
      .populate('lastMessage.sender', 'name')
      .sort('-updatedAt');

    res.status(200).json({
      success: true,
      count: chats.length,
      data: chats
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single chat
// @route   GET /api/chat/:id
// @access  Private
export const getChat = async (req, res, next) => {
  try {
    const chat = await Chat.findById(req.params.id)
      .populate('participants', 'name avatar role');

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found'
      });
    }

    // Check if user is participant
    if (!isUserParticipant(chat, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this chat'
      });
    }

    res.status(200).json({
      success: true,
      data: chat
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new chat
// @route   POST /api/chat
// @access  Private
export const createChat = async (req, res, next) => {
  try {
    const { participantId, jobId, initialMessage } = req.body;

    if (!participantId || String(participantId) === String(req.user._id)) {
      return res.status(400).json({
        success: false,
        message: 'A valid participant is required'
      });
    }

    const participant = await User.findById(participantId);
    if (!participant || participant.isActive === false) {
      return res.status(404).json({
        success: false,
        message: 'Participant not found'
      });
    }

    // Check if chat already exists
    let chat = await Chat.findOne({
      participants: { $all: [req.user._id, participantId] },
      ...(jobId ? { job: jobId } : {})
    });

    if (!chat) {
      chat = await Chat.create({
        participants: [req.user._id, participantId],
        job: jobId || null
      });
    }

    const text = sanitizeInput(initialMessage, 5000);

    if (text) {
      await Message.create({
        chat: chat._id,
        sender: req.user._id,
        text
      });

      chat.lastMessage = {
        text,
        sender: req.user._id,
        timestamp: new Date()
      };
      await chat.save();
    }

    await chat.populate('participants', 'name avatar role');

    res.status(200).json({
      success: true,
      data: chat
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get messages for chat
// @route   GET /api/chat/:id/messages
// @access  Private
export const getMessages = async (req, res, next) => {
  try {
    const { page = 1, limit = 50 } = req.query;

    // Verify user is participant
    const chat = await Chat.findById(req.params.id);
    if (!chat || !isUserParticipant(chat, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const messages = await Message.find({ chat: req.params.id })
      .sort('-createdAt')
      .limit(parseInt(limit))
      .skip(skip)
      .populate('sender', 'name avatar');

    const total = await Message.countDocuments({ chat: req.params.id });

    // Clear unread count for the reading participant
    const userIdStr = String(req.user._id);
    const currentUnread = typeof chat.unreadCount?.get === 'function'
      ? chat.unreadCount.get(userIdStr)
      : (chat.unreadCount?.[userIdStr] || 0);
    if (currentUnread > 0) {
      if (typeof chat.unreadCount?.set === 'function') {
        chat.unreadCount.set(userIdStr, 0);
      } else {
        chat.unreadCount = { ...(chat.unreadCount || {}), [userIdStr]: 0 };
      }
      await chat.save();
    }

    res.status(200).json({
      success: true,
      count: messages.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      data: messages.reverse()
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Send message
// @route   POST /api/chat/:id/messages
// @access  Private
export const sendMessage = async (req, res, next) => {
  try {
    const { text: rawText, attachments } = req.body;
    const text = sanitizeInput(rawText, 5000);

    if (!text) {
      return res.status(400).json({
        success: false,
        message: 'Message text is required'
      });
    }

    // Verify user is participant
    const chat = await Chat.findById(req.params.id);
    if (!chat || !isUserParticipant(chat, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    const safeAttachments = Array.isArray(attachments)
      ? attachments.slice(0, 5).map((attachment) => sanitizeInput(attachment, 500)).filter(Boolean)
      : [];

    const message = await Message.create({
      chat: req.params.id,
      sender: req.user._id,
      text,
      attachments: safeAttachments
    });

    // Update chat's last message
    chat.lastMessage = {
      text,
      sender: req.user._id,
      timestamp: new Date()
    };

    // Update unread count for other participants
    if (!chat.unreadCount || typeof chat.unreadCount !== 'object') {
      chat.unreadCount = {};
    }
    chat.participants.forEach(participant => {
      const pId = typeof participant === 'object' && participant !== null ? String(participant._id || participant) : String(participant);
      if (pId !== String(req.user._id)) {
        if (typeof chat.unreadCount.get === 'function') {
          const currentCount = chat.unreadCount.get(pId) || 0;
          chat.unreadCount.set(pId, currentCount + 1);
        } else {
          chat.unreadCount[pId] = (chat.unreadCount[pId] || 0) + 1;
        }
      }
    });

    await chat.save();

    await message.populate('sender', 'name avatar');

    // Emit socket event if io available
    const io = req.app.get('io');
    if (io) {
      io.to(req.params.id).emit('receive-message', message);
    }

    res.status(201).json({
      success: true,
      data: message
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Send message with AI response
// @route   POST /api/chat/ai/message
// @access  Public
export const sendAIMessage = async (req, res, next) => {
  try {
    const { message, conversationId, role } = req.body;

    if (!message) {
      return res.status(400).json({ success: false, message: 'Message is required' });
    }

    // Use shared aiService instead of duplicate Groq client
    const allowedRoles = ['worker', 'employer', 'admin', 'general'];
    const chatRole = allowedRoles.includes(role) ? role : (req.user?.role || 'worker');
    const aiResponse = await aiService.chat(
      message,
      conversationId || `chat-${Date.now()}`,
      chatRole
    );

    res.status(200).json({
      success: true,
      data: {
        message: aiResponse,
        conversationId: conversationId || `chat-${Date.now()}`
      }
    });

  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process message',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// @desc    Clear AI conversation
// @route   DELETE /api/chat/ai/conversation/:conversationId
// @access  Public
export const clearAIConversation = async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    aiService.clearConversation(conversationId);

    res.status(200).json({
      success: true,
      message: 'Conversation cleared'
    });
  } catch (error) {
    next(error);
  }
};
