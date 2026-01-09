import { Injectable, OnModuleInit } from '@nestjs/common';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { AppConfigService } from '@app/config';
import * as schema from './schemas';

@Injectable()
export class DatabaseService implements OnModuleInit {
  private pool: Pool;
  public db: NodePgDatabase<typeof schema>;

  constructor(private configService: AppConfigService) {}

  async onModuleInit() {
    const dbConfig = this.configService.database;
    
    this.pool = new Pool({
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      password: dbConfig.password,
      database: dbConfig.database,
      ssl: dbConfig.ssl,
    });

    this.db = drizzle(this.pool, { schema });
  }

  async onModuleDestroy() {
    await this.pool.end();
  }

  getDb(): NodePgDatabase<typeof schema> {
    return this.db;
  }
}
