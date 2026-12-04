import { z } from 'zod'

// Único lugar da API que lê process.env (invariante G5).
// Todos os valores têm padrão para que os testes unitários rodem sem .env;
// em execução real o .env gerado pelo script de subida preenche os valores.
const schema = z.object({
  DATABASE_URL: z.string().min(1).default('postgresql://balcao:balcao@localhost:5432/balcao'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  JWT_SECRET: z.string().min(1).default('dev-secret'),
  AI_MODE: z.enum(['fake', 'openai']).default('fake'),
  OPENAI_API_KEY: z.string().default(''),
  UPLOAD_DIR: z.string().min(1).default('/tmp/balcao/uploads'),
  PORT: z.coerce.number().int().min(1).default(4000),
  TRIAGE_INTERVAL_MS: z.coerce.number().int().min(100).default(2000),
  FRONT_ORIGIN: z.string().min(1).default('http://localhost:5173'),
})

export const env = schema.parse(process.env)
