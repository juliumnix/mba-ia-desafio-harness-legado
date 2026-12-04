import { DatabaseHealth } from '../repositories/health-repository'

export class HealthService {
  constructor(private db: DatabaseHealth) {}

  async check(): Promise<void> {
    await this.db.ping()
  }
}
