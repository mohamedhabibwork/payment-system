import { Module } from '@nestjs/common';
import { AppConfigModule } from '@app/config';
import { DatabaseModule } from '@app/database';
import { InvoiceController } from './invoice.controller';
import { InvoiceService } from './invoice.service';
import { PdfService } from './pdf.service';
import { S3Service } from './s3.service';

@Module({
  imports: [AppConfigModule, DatabaseModule],
  controllers: [InvoiceController],
  providers: [InvoiceService, PdfService, S3Service],
})
export class InvoiceModule {}
