import { Module } from '@nestjs/common';
import { AppConfigModule } from '@app/config';
import { DatabaseModule } from '@app/database';
import { TenantController } from './tenant.controller';
import { TenantService } from './tenant.service';

@Module({
  imports: [AppConfigModule, DatabaseModule],
  controllers: [TenantController],
  providers: [TenantService],
})
export class TenantModule {}
