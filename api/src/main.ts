import { env } from './config/env'
import { app } from './http/app'
import { logger } from './infra/logger'

const port = env.PORT

app.listen(port, () => {
  logger.info('API rodando', { port })
})
