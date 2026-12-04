import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// A porta vem de WEB_PORT (definida por scripts/up.sh por cópia) para duas
// cópias rodarem ao mesmo tempo; o padrão é 5173.
const port = Number(process.env.WEB_PORT ?? 5173)

export default defineConfig({
  plugins: [react()],
  server: {
    port,
    strictPort: true,
  },
  preview: {
    port,
    strictPort: true,
    host: '0.0.0.0',
  },
})
