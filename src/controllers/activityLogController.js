import { ActivityLog } from '../models/ActivityLog.js'
import { AppError } from '../middleware/errorHandler.js'

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export async function listActivityLogs(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50))
    const filter = {}

    if (req.query.action && req.query.action !== 'all') {
      const action = String(req.query.action).trim()
      if (action.endsWith('.*') || action.endsWith('.')) {
        filter.action = new RegExp(`^${escapeRegex(action.replace(/\.\*$/, '.'))}`)
      } else if (action.includes('.')) {
        filter.action = action
      } else {
        filter.action = new RegExp(`^${escapeRegex(action)}\\.`)
      }
    }

    if (req.query.actor) {
      filter.actor = req.query.actor
    }

    if (req.query.q) {
      const q = escapeRegex(String(req.query.q).trim())
      filter.$or = [
        { actorEmail: new RegExp(q, 'i') },
        { actorName: new RegExp(q, 'i') },
        { action: new RegExp(q, 'i') },
        { resourceLabel: new RegExp(q, 'i') },
        { resourceId: new RegExp(q, 'i') },
        { ip: new RegExp(q, 'i') },
      ]
    }

    if (req.query.from || req.query.to) {
      filter.createdAt = {}
      if (req.query.from) {
        const from = new Date(req.query.from)
        if (Number.isNaN(from.getTime())) {
          throw new AppError('Invalid from date', 400)
        }
        filter.createdAt.$gte = from
      }
      if (req.query.to) {
        const to = new Date(req.query.to)
        if (Number.isNaN(to.getTime())) {
          throw new AppError('Invalid to date', 400)
        }
        filter.createdAt.$lte = to
      }
    }

    const [items, total] = await Promise.all([
      ActivityLog.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      ActivityLog.countDocuments(filter),
    ])

    res.json({
      success: true,
      data: {
        items: items.map((item) => item.toSafeJSON()),
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit) || 1,
        },
      },
    })
  } catch (error) {
    next(error)
  }
}
