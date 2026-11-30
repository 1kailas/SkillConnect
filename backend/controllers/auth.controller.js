import { validationResult } from 'express-validator';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import User from '../models/User.model.js';
import Worker from '../models/Worker.model.js';
import Employer from '../models/Employer.model.js';
import { sanitizeInput } from '../utils/sanitize.js';
import { sendPasswordResetEmail } from '../services/mail.service.js';
import { presentUserOwner } from '../utils/presenters.js';

// Generate JWT token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '30d'
  });
};

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
export const register = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { name, email, phone, password, role } = req.body;

    // Sanitize inputs to prevent XSS
    const sanitizedName = sanitizeInput(name, 100);
    const sanitizedEmail = email.toLowerCase().trim();
    const sanitizedPhone = phone.trim();

    // Check if user exists
    const existingUser = await User.findOne({ $or: [{ email: sanitizedEmail }, { phone: sanitizedPhone }] });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email or phone'
      });
    }

    const workerFields = ['profession', 'skills', 'experience', 'bio', 'location', 'hourlyRate', 'availability'];
    const employerFields = ['companyName', 'companyType', 'companyDescription', 'website', 'industry', 'companySize', 'location'];
    const allowedFields = role === 'worker' ? workerFields : employerFields;
    const profileData = {};

    allowedFields.forEach(field => {
      if (req.body[field] === undefined) return;
      const value = req.body[field];
      if (typeof value === 'string') {
        profileData[field] = sanitizeInput(value, field === 'companyDescription' || field === 'bio' ? 2000 : 200);
      } else if (Array.isArray(value)) {
        profileData[field] = value
          .slice(0, 30)
          .map(item => (typeof item === 'string' ? sanitizeInput(item, 100) : item));
      } else {
        profileData[field] = value;
      }
    });

    let user;
    if (role === 'worker') {
      user = await Worker.create({
        name: sanitizedName,
        email: sanitizedEmail,
        phone: sanitizedPhone,
        password,
        role,
        ...profileData
      });
    } else if (role === 'employer') {
      user = await Employer.create({
        name: sanitizedName,
        email: sanitizedEmail,
        phone: sanitizedPhone,
        password,
        role,
        ...profileData
      });
    } else if (role === 'admin') {
      // Admin accounts cannot be created through public registration
      return res.status(403).json({
        success: false,
        message: 'Admin accounts cannot be registered publicly'
      });
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid role'
      });
    }

    // Remove password from response
    const userResponse = user.toObject();
    delete userResponse.password;

    // Generate token
    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      message: 'Registration successful',
      data: {
        ...presentUserOwner(userResponse),
        token
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
export const login = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { email, password } = req.body;

    // Find user and include password
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check password
    const isMatch = await user.matchPassword(password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Your account has been deactivated'
      });
    }

    // Remove password from response
    const userResponse = user.toObject();
    delete userResponse.password;

    // Generate token
    const token = generateToken(user._id);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        ...presentUserOwner(userResponse),
        token
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user by ID
// @route   GET /api/auth/me
// @access  Private (with protect middleware)
export const getMe = async (req, res, next) => {
  try {
    // Only use authenticated user ID from JWT token
    const userId = req.user._id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      data: presentUserOwner(user)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/update-profile
// @access  Private (with protect middleware)
export const updateProfile = async (req, res, next) => {
  try {
    // Only use authenticated user ID from JWT token
    const userId = req.user._id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    let user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Base fields that all users can update
    const fieldsToUpdate = {};
    if (req.body.name) fieldsToUpdate.name = sanitizeInput(req.body.name);
    if (req.body.phone) fieldsToUpdate.phone = String(req.body.phone).trim();
    if (req.body.avatar) fieldsToUpdate.avatar = String(req.body.avatar).trim();
    if (req.body.language) fieldsToUpdate.language = sanitizeInput(req.body.language, 40);
    if (req.body.timeZone) fieldsToUpdate.timeZone = sanitizeInput(req.body.timeZone, 60);
    if (req.body.preferences && typeof req.body.preferences === 'object') {
      fieldsToUpdate.preferences = {
        ...(user.preferences || {}),
        ...req.body.preferences
      };
    }

    // Worker-specific fields
    if (user.role === 'worker') {
      if (req.body.profession) fieldsToUpdate.profession = sanitizeInput(req.body.profession, 100);
      if (req.body.skills) fieldsToUpdate.skills = req.body.skills;
      if (req.body.languages && Array.isArray(req.body.languages)) {
        fieldsToUpdate.languages = req.body.languages.slice(0, 15).map(l => sanitizeInput(String(l), 40)).filter(Boolean);
      }
      if (req.body.experience !== undefined) {
        const expNum = Number(String(req.body.experience).replace(/[^\d.]/g, ''));
        fieldsToUpdate.experience = Number.isFinite(expNum) ? expNum : 0;
      }
      if (req.body.bio !== undefined) fieldsToUpdate.bio = sanitizeInput(req.body.bio, 2000);
      if (req.body.hourlyRate !== undefined) {
        const rateNum = Number(String(req.body.hourlyRate).replace(/[^\d.]/g, ''));
        fieldsToUpdate.hourlyRate = Number.isFinite(rateNum) ? rateNum : 0;
      }
      if (req.body.availability !== undefined) {
        if (typeof req.body.availability === 'string') {
          fieldsToUpdate.availability = { ...(user.availability || {}), status: req.body.availability };
        } else if (typeof req.body.availability === 'boolean') {
          fieldsToUpdate.availability = { ...(user.availability || {}), status: req.body.availability ? 'available' : 'busy' };
        } else if (typeof req.body.availability === 'object' && req.body.availability !== null) {
          fieldsToUpdate.availability = { ...(user.availability || {}), ...req.body.availability };
        }
      }

      // Handle location - can be string or object
      if (req.body.location) {
        if (typeof req.body.location === 'string') {
          fieldsToUpdate['location.address'] = sanitizeInput(req.body.location, 200);
          fieldsToUpdate['location.city'] = sanitizeInput(req.body.location.split(',')[0], 100);
        } else if (typeof req.body.location === 'object') {
          if (req.body.location.address) fieldsToUpdate['location.address'] = sanitizeInput(req.body.location.address, 200);
          if (req.body.location.city) fieldsToUpdate['location.city'] = sanitizeInput(req.body.location.city, 100);
          if (req.body.location.state) fieldsToUpdate['location.state'] = sanitizeInput(req.body.location.state, 100);
          if (req.body.location.pincode) fieldsToUpdate['location.pincode'] = sanitizeInput(req.body.location.pincode, 20);
          if (Array.isArray(req.body.location.coordinates) && req.body.location.coordinates.length >= 2) {
            const lng = Number(req.body.location.coordinates[0]);
            const lat = Number(req.body.location.coordinates[1]);
            if (Number.isFinite(lng) && Number.isFinite(lat) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
              fieldsToUpdate['location.type'] = 'Point';
              fieldsToUpdate['location.coordinates'] = [lng, lat];
            }
          }
        }
      }

      // Use Worker model for worker updates
      const updatedUser = await Worker.findByIdAndUpdate(
        userId,
        { $set: fieldsToUpdate },
        {
          new: true,
          runValidators: true
        }
      );

      return res.status(200).json({
        success: true,
        data: presentUserOwner(updatedUser)
      });
    }

    // Employer-specific fields
    if (user.role === 'employer') {
      if (req.body.companyName) fieldsToUpdate.companyName = sanitizeInput(req.body.companyName);
      const companyDescription = req.body.companyDescription ?? req.body.description;
      if (companyDescription !== undefined) fieldsToUpdate.companyDescription = sanitizeInput(companyDescription, 5000);
      if (req.body.website !== undefined) fieldsToUpdate.website = String(req.body.website).trim();
      if (req.body.companySize) fieldsToUpdate.companySize = sanitizeInput(req.body.companySize);
      if (req.body.industry) fieldsToUpdate.industry = sanitizeInput(req.body.industry);
      if (req.body.companyType) fieldsToUpdate.companyType = sanitizeInput(req.body.companyType);
      if (req.body.foundedYear) fieldsToUpdate.foundedYear = sanitizeInput(req.body.foundedYear);
      if (req.body.hiring !== undefined) fieldsToUpdate.hiring = Boolean(req.body.hiring);
      if (req.body.location) {
        if (typeof req.body.location === 'string') {
          fieldsToUpdate['location.address'] = sanitizeInput(req.body.location, 200);
          fieldsToUpdate['location.city'] = sanitizeInput(req.body.location.split(',')[0], 100);
        } else {
          fieldsToUpdate.location = req.body.location;
        }
      }

      // Use Employer model for employer updates
      const updatedUser = await Employer.findByIdAndUpdate(
        userId,
        { $set: fieldsToUpdate },
        {
          new: true,
          runValidators: true
        }
      );

      return res.status(200).json({
        success: true,
        data: presentUserOwner(updatedUser)
      });
    }

    // For other roles, use base User model
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { $set: fieldsToUpdate },
      {
        new: true,
        runValidators: true
      }
    );

    res.status(200).json({
      success: true,
      data: presentUserOwner(updatedUser)
    });
  } catch (error) {
    console.error('Update profile error:', error);
    next(error);
  }
};

// @desc    Update password
// @route   PUT /api/auth/update-password
// @access  Private (with protect middleware)
export const updatePassword = async (req, res, next) => {
  try {
    // Only use authenticated user ID from JWT token
    const userId = req.user._id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    const user = await User.findById(userId).select('+password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Check current password
    if (!(await user.matchPassword(req.body.currentPassword))) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    user.password = req.body.newPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password updated successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Forgot Password - generate reset token
// @route   POST /api/auth/forgot-password
// @access  Public
export const forgotPassword = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { email } = req.body;
    const sanitizedEmail = email.toLowerCase().trim();

    // Always return the same response to avoid leaking registered email addresses
    const genericResponse = {
      success: true,
      message: 'If an account with that email exists, password reset instructions have been sent.'
    };

    const user = await User.findOne({ email: sanitizedEmail });
    if (!user) {
      return res.status(200).json(genericResponse);
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    // Token expires in 1 hour
    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpire = Date.now() + 60 * 60 * 1000;
    await user.save();

    // Reset URL (first configured frontend origin)
    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').split(',')[0].trim();
    const resetUrl = `${frontendUrl}/auth/reset-password/${resetToken}`;

    const emailSent = await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl
    }).catch((error) => {
      console.error('Failed to send password reset email:', error.message);
      return false;
    });

    if (process.env.NODE_ENV !== 'production') {
      console.log(`\n🔑 Password reset requested for: ${user.email}`);
      console.log(`🔗 Reset Link: ${resetUrl}\n`);
    }

    res.status(200).json({
      ...genericResponse,
      ...(process.env.NODE_ENV !== 'production' && {
        data: {
          resetUrl,
          resetToken,
          emailSent,
          expiresIn: '1 hour'
        }
      })
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset Password using token
// @route   POST /api/auth/reset-password/:token
// @access  Public
export const resetPassword = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const resetToken = req.params.token;
    if (!resetToken) {
      return res.status(400).json({
        success: false,
        message: 'Password reset token is required'
      });
    }

    const newPassword = req.body.password || req.body.newPassword;
    if (!newPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password is required'
      });
    }

    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    // Find user with matching token and valid expiration
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() }
    }).select('+password');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Password reset token is invalid or has expired'
      });
    }

    // Set new password (saved in DB and hashed via SQLiteDocument pre-save hook)
    user.password = newPassword;
    user.resetPasswordToken = null;
    user.resetPasswordExpire = null;
    await user.save();

    const token = generateToken(user._id);

    const userObj = user.toObject();
    delete userObj.password;

    res.status(200).json({
      success: true,
      message: 'Password reset successfully! You are now logged in.',
      data: {
        ...userObj,
        token
      }
    });
  } catch (error) {
    next(error);
  }
};
