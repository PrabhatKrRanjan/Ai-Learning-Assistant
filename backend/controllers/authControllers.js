import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { validationResult } from 'express-validator';
import User from '../models/User.js';
import sendEmail from '../utils/sendEmail.js';
import { buildWelcomeEmail, buildResetPasswordEmail } from '../utils/emailTemplates.js';
import getFrontendUrl from '../utils/getFrontendUrl.js';


// Generate JWT Token
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRE || "7d",
    });
};

// @desc    Register new User
// @route   POST /api/auth/register
// @access  Public
export const register = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: errors.array()[0].msg,
                statusCode: 400,
            });
        }

        const { username, email, password } = req.body;

        // Check if user exists
        const userExists = await User.findOne({ $or: [{ email }, { username }] });
        if (userExists) {
            return res.status(400).json({
                success: false,
                error: userExists.email === email ? "Email already registered" : "Username already taken",
                statusCode: 400,
            });
        }

        // Create user
        const user = await User.create({ username, email, password });

        // Generate Token immediately so signup never waits on email delivery
        const token = generateToken(user._id);

        // Send welcome email asynchronously in the background
        let frontendUrl = null;
        try {
            frontendUrl = getFrontendUrl(req);
        } catch (urlErr) {
            console.error('Welcome email frontend URL error:', urlErr.message);
        }
        const loginUrl = frontendUrl ? `${frontendUrl}/login` : '';
        const welcomeEmail = buildWelcomeEmail({ username: user.username, loginUrl });

        sendEmail({
            to: user.email,
            ...welcomeEmail,
        }).catch((emailErr) => {
            console.error('Welcome email send error:', emailErr.message);
        });

        res.status(201).json({
            success: true,
            message: "Account created successfully! A welcome email is on the way.",
            data: {
                user: {
                    id: user._id,
                    username: user.username,
                    email: user.email,
                    profileImage: user.profileImage,
                    createdAt: user.createdAt,
                },
                token
            }
        })

    } catch (error) {
        next(error)
    }
}

// @desc    Login user
// @routes  POST /api/auth/login
// @access  Public
export const login = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: errors.array()[0].msg,
                statusCode: 400,
            });
        }

        const { email, password } = req.body;
        // Validate input 
        if (!email || !password) {
            return res.status(400).json({
                success: false,
                error: "Please provide email and password",
                statusCode: 400,
            })
        }

        // Check for user (include password for comparison)
        const user = await User.findOne({ email }).select('+password')

        if(!user) {
            return res.status(401).json({
                success: false,
                error: "Invalid credentials",
                statusCode: 401,
            })
        }

        // Check password
        const isMatch = await user.matchPassword(password)

        if(!isMatch) {
            return res.status(401).json({
                success: false,
                error: "Invalid credentials",
                statusCode: 401,
            })
        }

        // Generate token
        const token = generateToken(user._id) 
        res.status(200).json({
            success: true,
            message: "Login successful",
            data: {
                user: {
                    id: user._id,
                    username: user.username,
                    email: user.email,
                    profileImage: user.profileImage,
                },
                token,
            }
        })
    } catch (error) {
        next(error)
    }
}

// @desc    Get User Profile
// @routes  GET /api/auth/profile
// @access  Private
export const getProfile = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id)
        res.status(200).json({
            success: true,
            data: {
                id: user._id,
                username: user.username,
                email: user.email,
                profileImage: user.profileImage,
                createdAt: user.createdAt,
                updatedAt: user.updatedAt,
            },
        });
    } catch (error) {
        next(error)
    }
}

// @desc    Update Profile
// @routes  PUT /api/auth/profile
// @access  Private
export const updateProfile = async (req, res, next) => {
    try {
        const { username, email, profileImage } = req.body;
        const user = await User.findById(req.user._id)
        if(!user) {
            return res.status(401).json({
                success: false,
                error: "User not found",
                statusCode: 401, 
            })
        }

        if (username) user.username = username;
        if (email) user.email = email;
        if (profileImage) user.profileImage = profileImage;

        await user.save();

        res.status(200).json({
            success: true,
            data: {
                id: user._id,
                username: user.username,
                email: user.email,
                profileImage: user.profileImage,
                updatedAt: user.updatedAt,
            },
            message: "Profile updated successfully"
        })
    } catch (error) {
        next(error)
    }
}

// @desc    Change Password
// @routes  POST /api/auth/change-password
// @access  Private
export const changePassword = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: errors.array()[0].msg,
                statusCode: 400,
            });
        }

        const { currentPassword, newPassword } = req.body;

        // Check if req have password
        if(!currentPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                error: "Please provide current and new password",
                statusCode: 400,
            })
        }

        // Find password
        // const user = await User.findById(req.user._id)
        const user = await User.findById(req.user._id).select('+password');

        // Check password
        const isMatch = await user.matchPassword(currentPassword)

        if(!isMatch) {
            return res.status(401).json({
                success: false,
                error: "Current password is incorrect",
                message: "Current password is incorrect",
                statusCode: 401,
            })
        }

        // update password
        user.password = newPassword
        await user.save()

        res.status(200).json({
            success: true,
            message: "Password updated successfully"
        })

    } catch (error) {
        next(error)
    }
}

// @desc    Forgot Password - send reset link via email
// @route   POST /api/auth/forgot-password
// @access  Public
export const forgotPassword = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: errors.array()[0].msg,
                statusCode: 400,
            });
        }

        const { email } = req.body;
        const user = await User.findOne({ email });

        const genericResponse = {
            success: true,
            message: 'If an account with that email exists, a password reset link has been sent.',
        };

        if (!user) {
            return res.status(200).json(genericResponse);
        }

        // Generate random token and store its SHA-256 hash
        const rawToken = crypto.randomBytes(32).toString('hex');
        const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

        user.resetPasswordToken = hashedToken;
        user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
        await user.save({ validateBeforeSave: false });

        const frontendUrl = getFrontendUrl(req);
        if (!frontendUrl) {
            return res.status(500).json({
                success: false,
                error: 'Could not determine frontend URL for reset link. Please configure FRONTEND_URL.',
                statusCode: 500,
            });
        }
        const resetUrl = `${frontendUrl}/reset-password/${rawToken}`;

        const resetEmail = buildResetPasswordEmail({ username: user.username, resetUrl });

        try {
            await sendEmail({
                to: user.email,
                ...resetEmail,
            });
        } catch (emailErr) {
            user.resetPasswordToken = null;
            user.resetPasswordExpires = null;
            await user.save({ validateBeforeSave: false });
            console.error('Reset email send error:', emailErr.message);
            return res.status(500).json({
                success: false,
                error: 'Failed to send reset email. Please try again later.',
                statusCode: 500,
            });
        }

        return res.status(200).json(genericResponse);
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
                error: errors.array()[0].msg,
                statusCode: 400,
            });
        }

        const { token } = req.params;
        const { password } = req.body;

        const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

        const user = await User.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpires: { $gt: Date.now() },
        }).select('+resetPasswordToken +resetPasswordExpires');

        if (!user) {
            return res.status(400).json({
                success: false,
                error: 'Invalid or expired password reset link.',
                statusCode: 400,
            });
        }

        user.password = password;
        user.resetPasswordToken = null;
        user.resetPasswordExpires = null;
        await user.save();

        return res.status(200).json({
            success: true,
            message: 'Password has been reset successfully. Please sign in.',
        });
    } catch (error) {
        next(error);
    }
};
