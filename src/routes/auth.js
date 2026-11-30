import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import {
  changePassword,
  forgotPassword,
  login,
  me,
  resetPassword,
} from '../controllers/authController.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts. Try again later.' },
})

const forgotLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many password reset requests. Try again later.',
  },
})

const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many reset attempts. Try again later.' },
})

router.post('/login', loginLimiter, login)
router.post('/forgot-password', forgotLimiter, forgotPassword)
router.post('/reset-password', resetLimiter, resetPassword)
router.post('/change-password', requireAuth, changePassword)
router.get('/me', requireAuth, me)

export default router
