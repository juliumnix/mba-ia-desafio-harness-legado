import { Router } from 'express'
import { asyncHandler } from '../errors'
import { requireAuth, requireRole } from '../middlewares/auth'
import { statsService } from '../../container'

const router = Router()

router.get(
  '/',
  requireAuth,
  requireRole('admin'),
  asyncHandler(async (_req, res) => {
    res.json(await statsService.stats())
  }),
)

export default router
