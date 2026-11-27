import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

/**
 * Global omit: the password hash never comes back from any query unless one
 * explicitly asks for it with `omit: { passwordHash: false }` (only the login
 * lookup does). Passing the options type to PrismaClient makes the omission
 * visible to TypeScript too.
 */
const PRISMA_OPTIONS = {
  omit: { user: { passwordHash: true } },
} satisfies Prisma.PrismaClientOptions;

/** The single data access layer of the API. */
@Injectable()
export class PrismaService
  extends PrismaClient<typeof PRISMA_OPTIONS>
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super(PRISMA_OPTIONS);
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
