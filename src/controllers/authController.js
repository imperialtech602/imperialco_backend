import crypto from 'node:crypto'
import { z } from 'zod'
import { Admin } from '../models/Admin.js'
import { signToken } from '../middleware/auth.js'
import { AppError } from '../middleware/errorHandler.js'
import { isMailConfigured, sendPasswordResetEmail } from '../utils/mailer.js'
import { writeActivityLog } from '../utils/activityLog.js'

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
})

const forgotSchema = z.object({
  email: z.string().email(),
})

const resetSchema = z.object({
  token: z.string().min(20),
  password: z.string().min(6),
})

const changeSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6),
})

function hashResetToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex')
}

const GENERIC_FORGOT_MESSAGE =
  'If an account exists for that email, a reset link has been sent.'

export async function login(req, res, next) {
  try {
    const body = loginSchema.parse(req.body)
    const admin = await Admin.findOne({ email: body.email.toLowerCase() })
    if (!admin || !admin.isActive) throw new AppError('Invalid email or password', 401)

    const ok = await admin.comparePassword(body.password)
    if (!ok) throw new AppError('Invalid email or password', 401)

    const token = signToken(admin)
    writeActivityLog({
      req,
      action: 'auth.login',
      resourceType: 'admin',
      resourceId: admin._id,
      resourceLabel: admin.email,
      actorOverride: admin,
    })
    res.json({
      success: true,
      data: {
        token,
        admin: admin.toSafeJSON(),
      },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return next(new AppError('Invalid login payload', 400, error.flatten()))
    }
    next(error)
  }
}

export async function me(req, res) {
  res.json({
    success: true,
    data: req.admin.toSafeJSON(),
  })
}

export async function forgotPassword(req, res, next) {
  try {
    const body = forgotSchema.parse(req.body)
    const email = body.email.toLowerCase()
    const admin = await Admin.findOne({ email, isActive: true })

    // Always return the same message to avoid email enumeration.
    if (!admin) {
      return res.json({ success: true, message: GENERIC_FORGOT_MESSAGE })
    }

    if (!isMailConfigured()) {
      throw new AppError(
        'Password reset email is not configured. Contact your administrator.',
        503,
      )
    }

    const rawToken = crypto.randomBytes(32).toString('hex')
    admin.passwordResetToken = hashResetToken(rawToken)
    admin.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000)
    await admin.save()

    const result = await sendPasswordResetEmail(admin, rawToken)
    if (result?.skipped) {
      admin.passwordResetToken = null
      admin.passwordResetExpires = null
      await admin.save()
      throw new AppError(
        'Password reset email is not configured. Contact your administrator.',
        503,
      )
    }

    writeActivityLog({
      req,
      action: 'auth.password_reset_request',
      resourceType: 'admin',
      resourceId: admin._id,
      resourceLabel: admin.email,
      actorOverride: admin,
    })
    res.json({ success: true, message: GENERIC_FORGOT_MESSAGE })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return next(new AppError('Invalid email address', 400, error.flatten()))
    }
    next(error)
  }
}

export async function resetPassword(req, res, next) {
  try {
    const body = resetSchema.parse(req.body)
    const tokenHash = hashResetToken(body.token)

    const admin = await Admin.findOne({
      passwordResetToken: tokenHash,
      passwordResetExpires: { $gt: new Date() },
      isActive: true,
    }).select('+passwordResetToken +passwordResetExpires')

    if (!admin) {
      throw new AppError('Reset link is invalid or has expired', 400)
    }

    admin.passwordHash = await Admin.hashPassword(body.password)
    admin.passwordResetToken = null
    admin.passwordResetExpires = null
    await admin.save()

    writeActivityLog({
      req,
      action: 'auth.password_reset',
      resourceType: 'admin',
      resourceId: admin._id,
      resourceLabel: admin.email,
      actorOverride: admin,
    })

    const token = signToken(admin)
    res.json({
      success: true,
      message: 'Password updated successfully',
      data: {
        token,
        admin: admin.toSafeJSON(),
      },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return next(new AppError('Invalid reset payload', 400, error.flatten()))
    }
    next(error)
  }
}

export async function changePassword(req, res, next) {
  try {
    const body = changeSchema.parse(req.body)
    const admin = await Admin.findById(req.admin._id)
    if (!admin || !admin.isActive) {
      throw new AppError('Invalid or inactive account', 401)
    }

    const ok = await admin.comparePassword(body.currentPassword)
    if (!ok) throw new AppError('Current password is incorrect', 400)

    if (body.currentPassword === body.newPassword) {
      throw new AppError('New password must be different from the current password', 400)
    }

    admin.passwordHash = await Admin.hashPassword(body.newPassword)
    admin.passwordResetToken = null
    admin.passwordResetExpires = null
    await admin.save()

    writeActivityLog({
      req,
      action: 'auth.password_change',
      resourceType: 'admin',
      resourceId: admin._id,
      resourceLabel: admin.email,
    })

    const token = signToken(admin)
    res.json({
      success: true,
      message: 'Password changed successfully',
      data: {
        token,
        admin: admin.toSafeJSON(),
      },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return next(new AppError('Invalid password payload', 400, error.flatten()))
    }
    next(error)
  }
}
