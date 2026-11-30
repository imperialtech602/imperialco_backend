import { ActivityLog } from '../models/ActivityLog.js'

function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim()
  }
  return req.ip || req.socket?.remoteAddress || ''
}

/**
 * Persist an admin activity event. Never throws to callers.
 */
export function writeActivityLog({
  req,
  action,
  resourceType = '',
  resourceId = '',
  resourceLabel = '',
  meta,
  actorOverride = null,
} = {}) {
  if (!action) return

  const actor = actorOverride || req?.admin || null
  const doc = {
    actor: actor?._id || actor?.id || null,
    actorEmail: actor?.email || '',
    actorName: actor?.name || '',
    actorRole: actor?.role || '',
    action,
    resourceType: resourceType || '',
    resourceId: resourceId != null ? String(resourceId) : '',
    resourceLabel: resourceLabel || '',
    meta: meta === undefined ? undefined : meta,
    ip: req ? clientIp(req) : '',
    userAgent: req?.headers?.['user-agent'] || '',
  }

  ActivityLog.create(doc).catch((error) => {
    console.error('[activity-log] Failed to write', action, error.message)
  })
}
