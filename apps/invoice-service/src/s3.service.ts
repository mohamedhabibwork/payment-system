import { Injectable } from '@nestjs/common';
import { S3 } from 'aws-sdk';
import { AppConfigService } from '@app/config';

@Injectable()
export class S3Service {
  private s3: S3;
  private bucketName: string;

  constructor(private readonly configService: AppConfigService) {
    const s3Config = this.configService.s3;
    
    this.s3 = new S3({
      endpoint: s3Config.endpoint,
      accessKeyId: s3Config.accessKey,
      secretAccessKey: s3Config.secretKey,
      s3ForcePathStyle: s3Config.forcePathStyle,
      signatureVersion: 'v4',
    });

    this.bucketName = s3Config.bucket;
  }

  async uploadPdf(pdfBuffer: Buffer, invoiceNumber: string): Promise<string> {
    const key = `invoices/${invoiceNumber}.pdf`;

    await this.s3.putObject({
      Bucket: this.bucketName,
      Key: key,
      Body: pdfBuffer,
      ContentType: 'application/pdf',
      ACL: 'private',
    }).promise();

    // Generate signed URL valid for 7 days
    const signedUrl = await this.s3.getSignedUrlPromise('getObject', {
      Bucket: this.bucketName,
      Key: key,
      Expires: 604800, // 7 days in seconds
    });

    return signedUrl;
  }

  async getInvoicePdf(invoiceNumber: string): Promise<string> {
    const key = `invoices/${invoiceNumber}.pdf`;

    const signedUrl = await this.s3.getSignedUrlPromise('getObject', {
      Bucket: this.bucketName,
      Key: key,
      Expires: 604800,
    });

    return signedUrl;
  }

  async deleteInvoicePdf(invoiceNumber: string): Promise<void> {
    const key = `invoices/${invoiceNumber}.pdf`;

    await this.s3.deleteObject({
      Bucket: this.bucketName,
      Key: key,
    }).promise();
  }
}
