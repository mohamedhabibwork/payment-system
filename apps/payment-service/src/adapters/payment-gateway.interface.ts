export interface PaymentRequest {
  amount: string;
  currency: string;
  customerId: string;
  paymentMethodId?: string;
  description?: string;
  metadata?: Record<string, any>;
}

export interface PaymentResult {
  success: boolean;
  transactionId: string;
  gatewayTransactionId?: string;
  status: string;
  message?: string;
  metadata?: Record<string, any>;
}

export interface RefundRequest {
  transactionId: string;
  amount: string;
  reason?: string;
  metadata?: Record<string, any>;
}

export interface RefundResult {
  success: boolean;
  refundId: string;
  gatewayRefundId?: string;
  status: string;
  message?: string;
}

export interface PaymentMethodData {
  customerId: string;
  type: string;
  token?: string;
  cardNumber?: string;
  cardExpMonth?: string;
  cardExpYear?: string;
  cardCvv?: string;
  billingDetails?: Record<string, any>;
  metadata?: Record<string, any>;
}

export interface WebhookEvent {
  eventType: string;
  transactionId?: string;
  status: string;
  payload: Record<string, any>;
  timestamp: Date;
}

export interface PaymentGatewayAdapter {
  processPayment(data: PaymentRequest): Promise<PaymentResult>;
  refundPayment(data: RefundRequest): Promise<RefundResult>;
  createPaymentMethod(data: PaymentMethodData): Promise<string>;
  handleWebhook(payload: any, signature?: string): Promise<WebhookEvent>;
}
