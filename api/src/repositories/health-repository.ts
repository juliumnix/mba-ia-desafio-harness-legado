import { prisma } from './prisma'

export interface DatabaseHealth {
  ping(): Promise<void>
}

export class PrismaDatabaseHealth implements DatabaseHealth {
  async ping(): Promise<void> {
    await prisma.$queryRaw`SELECT 1`
  }
}

export const databaseHealth = new PrismaDatabaseHealth()
