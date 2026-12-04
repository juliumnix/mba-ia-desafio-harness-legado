import { NextFunction, Request, Response } from 'express'
import { logger } from '../../infra/logger'

// Log de todas as requisições e respostas da API.
export function requestLog(req: Request, res: Response, next: NextFunction) {
  const started = Date.now()
  res.on('finish', () => {
    logger.info('http', { method: req.method, url: req.originalUrl, status: res.statusCode, ms: Date.now() - started })
  })
  next()
}
