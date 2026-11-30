import mongoose from 'mongoose'

const activityLogSchema = new mongoose.Schema(
  {
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
      index: true,
    },
    actorEmail: { type: String, default: '', trim: true, index: true },
    actorName: { type: String, default: '', trim: true },
    actorRole: { type: String, default: '', trim: true },
    action: { type: String, required: true, trim: true, index: true },
    resourceType: { type: String, default: '', trim: true },
    resourceId: { type: String, default: '', trim: true },
    resourceLabel: { type: String, default: '', trim: true },
    meta: { type: mongoose.Schema.Types.Mixed, default: undefined },
    ip: { type: String, default: '' },
    userAgent: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

activityLogSchema.index({ createdAt: -1 })
activityLogSchema.index({ actor: 1, createdAt: -1 })
activityLogSchema.index({ action: 1, createdAt: -1 })

activityLogSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    actor: this.actor ? this.actor.toString() : null,
    actorEmail: this.actorEmail || '',
    actorName: this.actorName || '',
    actorRole: this.actorRole || '',
    action: this.action,
    resourceType: this.resourceType || '',
    resourceId: this.resourceId || '',
    resourceLabel: this.resourceLabel || '',
    meta: this.meta ?? null,
    ip: this.ip || '',
    userAgent: this.userAgent || '',
    createdAt: this.createdAt,
  }
}

export const ActivityLog = mongoose.model('ActivityLog', activityLogSchema)
