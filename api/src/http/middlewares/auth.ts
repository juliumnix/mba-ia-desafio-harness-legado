import { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../../config/env'
import { CurrentUser } from '../../domain/ticket'

// Aumenta o tipo Request do Express com o usuário autenticado (G2 não
// permite a sintaxe `namespace`, então a ampliação é feita por módulo).
declare module 'express-serve-static-core' {
  interface Request {
    user?: CurrentUser
  }
}

type TokenPayload = {
  sub: string
  role: CurrentUser['role']
}

const secret = env.JWT_SECRET

export function signToken(user: CurrentUser) {
  return jwt.sign({ sub: user.id, role: user.role }, secret, { expiresIn: '8h' })
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'unauthorized', message: 'Token ausente' })
  }
  try {
    const payload = jwt.verify(header.slice(7), secret) as TokenPayload
    req.user = { id: payload.sub, role: payload.role }
    next()
  } catch {
    return res.status(401).json({ error: 'unauthorized', message: 'Token inválido' })
  }
}

export function requireRole(...roles: CurrentUser['role'][]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.user
    if (!user || !roles.includes(user.role)) {
      return res.status(403).json({ error: 'forbidden', message: 'Sem permissão' })
    }
    next()
  }
}
