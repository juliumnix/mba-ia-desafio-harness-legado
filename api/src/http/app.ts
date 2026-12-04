import express from 'express'
import cors from 'cors'
import { env } from '../config/env'
import healthRoutes from './routes/health'
import authRoutes from './routes/auth'
import ticketRoutes from './routes/tickets'
import attachmentRoutes from './routes/attachments'
import statsRoutes from './routes/stats'
import { errorHandler, notFoundHandler } from './errors'
import { requestLog } from './middlewares/request-log'

export const app = express()

app.use(cors({ origin: env.FRONT_ORIGIN }))
app.use(express.json())
app.use(requestLog)

app.use('/api/health', healthRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/tickets', ticketRoutes)
app.use('/api/attachments', attachmentRoutes)
app.use('/api/stats', statsRoutes)

app.use(notFoundHandler)
app.use(errorHandler)
