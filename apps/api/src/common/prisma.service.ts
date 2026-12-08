import { Global, Injectable, Module, type OnModuleDestroy } from '@nestjs/common';
import { createPrismaClient, type PrismaClient } from '@stakeclone/database';

@Injectable()
export class PrismaService implements OnModuleDestroy {
  readonly db: PrismaClient = createPrismaClient();

  async onModuleDestroy(): Promise<void> {
    await this.db.$disconnect();
  }
}

@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}
