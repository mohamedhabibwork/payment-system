import { Module, Global } from '@nestjs/common';
import { DatabaseService } from './database.service';
import { AppConfigModule } from '@app/config';

@Global()
@Module({
  imports: [AppConfigModule],
  providers: [DatabaseService],
  exports: [DatabaseService],
})
export class DatabaseModule {}
