import { Router } from 'express'
import { listActivityLogs } from '../controllers/activityLogController.js'
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js'

const router = Router()

router.use(requireAuth, requireSuperAdmin)
router.get('/', listActivityLogs)

export default router
