import express from 'express';
import { body } from 'express-validator';
import {
  submitContact,
  getContacts,
  markContactRead,
  deleteContact
} from '../controllers/contact.controller.js';
import { protect, authorize } from '../middleware/auth.middleware.js';
import { validateObjectId } from '../middleware/validation.middleware.js';

const router = express.Router();

const contactValidation = [
  body('name').trim().notEmpty().withMessage('Full name is required').isLength({ max: 100 }),
  body('email').isEmail().withMessage('Please provide a valid email address'),
  body('phone').optional({ values: 'falsy' }).isLength({ max: 20 }).withMessage('Phone number is too long'),
  body('subject').trim().notEmpty().withMessage('Subject is required').isLength({ max: 150 }),
  body('message')
    .trim()
    .isLength({ min: 10, max: 5000 })
    .withMessage('Message must be between 10 and 5000 characters')
];

router.post('/', contactValidation, submitContact);

router.use(protect);
router.use(authorize('admin'));

router.get('/', getContacts);
router.patch('/:id/read', validateObjectId(), markContactRead);
router.delete('/:id', validateObjectId(), deleteContact);

export default router;
