import express from 'express';
import { body } from 'express-validator';
import { register, login, getProfile, updateProfile, changePassword, forgotPassword, resetPassword } from '../controllers/authControllers.js'
import protect from '../middleware/auth.js'
import { authLimiter } from '../middleware/rateLimiter.js'
const router = express.Router();

// Validattion middleware

// Shared password policy: min 8 chars, at least 1 letter, 1 digit, and 1 special character
const STRONG_PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/;
const STRONG_PASSWORD_MESSAGE =
    'Password must be at least 8 characters and include a letter, a number, and a special character';

const registerValidation = [
    body('username')
        .trim()
        .isLength({ min: 3 })
        .withMessage('Username must be at least 3 characters'),
    body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email'),
    body('password')
        .matches(STRONG_PASSWORD_REGEX)
        .withMessage(STRONG_PASSWORD_MESSAGE),
];

const loginValidation = [
    body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email'),
    body('password')
        .notEmpty()
        .withMessage('Password is required')
];

const forgotPasswordValidation = [
    body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email'),
];

const resetPasswordValidation = [
    body('password')
        .matches(STRONG_PASSWORD_REGEX)
        .withMessage(STRONG_PASSWORD_MESSAGE),
];

const changePasswordValidation = [
    body('currentPassword')
        .notEmpty()
        .withMessage('Current password is required'),
    body('newPassword')
        .matches(STRONG_PASSWORD_REGEX)
        .withMessage(STRONG_PASSWORD_MESSAGE),
];

// Public Routes (rate-limited)
router.post('/register', authLimiter, registerValidation, register)
router.post('/login', authLimiter, loginValidation, login);
router.post('/forgot-password', authLimiter, forgotPasswordValidation, forgotPassword);
router.post('/reset-password/:token', authLimiter, resetPasswordValidation, resetPassword);

// Protected Routes
router.get('/profile', protect, getProfile);
router.put('/profile', protect, updateProfile);
router.post('/change-password', protect, changePasswordValidation, changePassword);

export default router