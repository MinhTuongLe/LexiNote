import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private static pool?: Pool;
  private static adapter?: PrismaPg;

  constructor() {
    if (!PrismaService.pool) {
      PrismaService.pool = new Pool({
        connectionString: process.env.DATABASE_URL,
      });
      PrismaService.adapter = new PrismaPg(
        PrismaService.pool as unknown as ConstructorParameters<
          typeof PrismaPg
        >[0],
      );
    }
    super({
      adapter: PrismaService.adapter!,
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
    if (PrismaService.pool) {
      const pool = PrismaService.pool;
      PrismaService.pool = undefined;
      PrismaService.adapter = undefined;
      await pool.end();
    }
  }
}
