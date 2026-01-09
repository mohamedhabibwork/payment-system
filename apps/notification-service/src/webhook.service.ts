import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';

@Injectable()
export class WebhookService {
  async deliverWebhook(
    endpoint: string,
    eventType: string,
    payload: any,
    secretKey?: string,
  ): Promise<{ success: boolean; statusCode?: number; error?: string }> {
    try {
      const signature = this.generateSignature(payload, secretKey);
      const timestamp = Date.now();

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': signature,
          'X-Webhook-Timestamp': timestamp.toString(),
          'X-Event-Type': eventType,
          'User-Agent': 'Payment-SaaS-Webhook/1.0',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000), // 10 second timeout
      });

      return {
        success: response.ok,
        statusCode: response.status,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  private generateSignature(payload: any, secretKey?: string): string {
    const secret = secretKey || process.env.WEBHOOK_SECRET || 'default-secret';
    const payloadString = JSON.stringify(payload);
    
    return crypto
      .createHmac('sha256', secret)
      .update(payloadString)
      .digest('hex');
  }

  verifySignature(payload: any, signature: string, secretKey?: string): boolean {
    const expectedSignature = this.generateSignature(payload, secretKey);
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  }
}
