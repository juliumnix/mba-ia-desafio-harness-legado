import { Router } from 'express'
import { asyncHandler } from '../errors'
import { healthService } from '../../container'
import { logger } from '../../infra/logger'

const router = Router()

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    try {
      await healthService.check()
      res.json({ status: 'ok', db: 'ok' })
    } catch (err) {
      logger.error('health: banco fora', { error: err instanceof Error ? err.message : String(err) })
      res.status(503).json({ error: 'db_unavailable', message: 'Banco de dados não responde' })
    }
  }),
)

export default router
