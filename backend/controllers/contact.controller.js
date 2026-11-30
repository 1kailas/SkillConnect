import { validationResult } from 'express-validator';
import { ContactMessage, Notification, User } from '../database/sqlite.js';
import { sanitizeInput } from '../utils/sanitize.js';

// @desc    Submit contact inquiry
// @route   POST /api/contact
// @access  Public
export const submitContact = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { name, email, phone, subject, message } = req.body;

    const sanitizedMessage = sanitizeInput(message, 5000);
    const sanitizedSubject = sanitizeInput(subject, 150);

    const contactEntry = await ContactMessage.create({
      name: sanitizeInput(name, 100),
      email: email.toLowerCase().trim(),
      phone: phone ? String(phone).trim() : null,
      subject: sanitizedSubject,
      message: sanitizedMessage,
      status: 'unread',
      createdAt: new Date().toISOString()
    });

    // Notify administrators about incoming inquiries
    const admins = await User.find({ role: 'admin' });
    for (const admin of admins) {
      await Notification.create({
        recipient: admin._id,
        type: 'alert',
        title: `New Inquiry: ${sanitizedSubject}`,
        message: `Inquiry from ${sanitizeInput(name)} (${email}): "${sanitizedMessage.slice(0, 100)}..."`,
        isRead: false,
        createdAt: new Date().toISOString()
      });
    }

    res.status(201).json({
      success: true,
      message: 'Thank you for reaching out to SkillConnect Kerala! Our team has received your inquiry and will contact you promptly.',
      data: contactEntry
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all contact inquiries (Admin)
// @route   GET /api/contact
// @access  Private/Admin
export const getContacts = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 50 } = req.query;
    const pageNumber = Math.max(1, parseInt(page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));

    const query = status && status !== 'all' ? { status } : {};
    const allMessages = await ContactMessage.find(query).sort('-createdAt');
    const total = allMessages.length;
    const unread = allMessages.filter((item) => item.status === 'unread').length;

    const messages = allMessages.slice((pageNumber - 1) * pageSize, pageNumber * pageSize);

    res.status(200).json({
      success: true,
      count: messages.length,
      total,
      unread,
      page: pageNumber,
      pages: Math.ceil(total / pageSize) || 1,
      data: messages
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark contact inquiry as read (Admin)
// @route   PATCH /api/contact/:id/read
// @access  Private/Admin
export const markContactRead = async (req, res, next) => {
  try {
    const contact = await ContactMessage.findById(req.params.id);

    if (!contact) {
      return res.status(404).json({
        success: false,
        message: 'Inquiry not found'
      });
    }

    contact.status = 'read';
    await contact.save();

    res.status(200).json({
      success: true,
      message: 'Inquiry marked as read',
      data: contact
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete contact inquiry (Admin)
// @route   DELETE /api/contact/:id
// @access  Private/Admin
export const deleteContact = async (req, res, next) => {
  try {
    const contact = await ContactMessage.findById(req.params.id);

    if (!contact) {
      return res.status(404).json({
        success: false,
        message: 'Inquiry not found'
      });
    }

    await contact.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Inquiry deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};
