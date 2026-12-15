import crypto from 'crypto';
import { prisma } from '../../config/database.config';
import { orderService } from '../order/order.service';
import { createModuleLogger } from '../../utils/logger';
import { BadRequestError } from '../../common/middlewares/errorHandler.middleware';
import { PaymentStatus } from '@prisma/client';

const log = createModuleLogger('PaymentService');

export interface RazorpayWebhookPayload {
  entity: string;
  account_id?: string;
  event: string;
  contains?: string[];
  payload: {
    payment?: {
      entity: {
        id: string;
        entity: string;
        amount: number;
        currency: string;
        status: string;
        order_id?: string;
        invoice_id?: string | null;
        international?: boolean;
        method?: string;
        amount_refunded?: number;
        refund_status?: string | null;
        captured?: boolean;
        description?: string;
        card_id?: string | null;
        bank?: string | null;
        wallet?: string | null;
        vpa?: string | null;
        email?: string;
        contact?: string;
        notes?: Record<string, any>;
        error_code?: string | null;
        error_description?: string | null;
        created_at?: number;
      };
    };
    order?: {
      entity: {
        id: string;
        entity: string;
        amount: number;
        amount_paid: number;
        amount_due: number;
        currency: string;
        receipt?: string;
        offer_id?: string | null;
        status: string;
        attempts: number;
        notes?: Record<string, any>;
        created_at?: number;
      };
    };
  };
  created_at?: number;
}

export class PaymentService {
  /**
   * Verifies the Razorpay webhook signature using HMAC SHA256 over raw body.
   */
  public verifyWebhookSignature(rawBody: Buffer | string, signature: string): boolean {
    if (!signature) {
      log.warn('[Razorpay Webhook] Verification failed: missing x-razorpay-signature header.');
      return false;
    }

    const secret =
      process.env.RAZORPAY_WEBHOOK_SECRET ||
      process.env.RAZORPAY_KEY_SECRET ||
      'test_webhook_secret';

    const payloadBuffer = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, 'utf-8');
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(payloadBuffer)
      .digest('hex');

    const signatureBuffer = Buffer.from(signature, 'utf-8');
    const expectedBuffer = Buffer.from(expectedSignature, 'utf-8');

    if (signatureBuffer.length !== expectedBuffer.length) {
      log.warn('[Razorpay Webhook] Signature length mismatch.');
      return false;
    }

    const isValid = crypto.timingSafeEqual(signatureBuffer, expectedBuffer);
    if (!isValid) {
      log.warn('[Razorpay Webhook] HMAC SHA256 signature verification mismatch.');
    }
    return isValid;
  }

  /**
   * Process Razorpay webhook event idempotently.
   */
  public async handleWebhook(
    rawBody: Buffer | string,
    signature: string,
    eventPayload: RazorpayWebhookPayload
  ): Promise<{ status: string; event: string; orderId?: string; paymentId?: string }> {
    const isValid = this.verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      throw new BadRequestError('Invalid Razorpay webhook signature.');
    }

    const eventName = eventPayload.event;
    const paymentEntity = eventPayload.payload?.payment?.entity;
    const orderEntity = eventPayload.payload?.order?.entity;

    const rzpOrderId = paymentEntity?.order_id || orderEntity?.id;
    const rzpPaymentId = paymentEntity?.id;
    const notes = paymentEntity?.notes || orderEntity?.notes;

    // Log event safely (never log secrets or signatures)
    log.info(
      `[Razorpay Webhook Event] event=${eventName}, rzpOrderId=${rzpOrderId || 'N/A'}, rzpPaymentId=${rzpPaymentId || 'N/A'}`
    );

    if (!eventName) {
      return { status: 'ignored', event: 'unknown' };
    }

    // 1. Resolve internal Payment & Order record in database
    let paymentRecord = null;

    if (rzpOrderId) {
      paymentRecord = await prisma.payment.findFirst({
        where: { gatewayOrderId: rzpOrderId },
        include: { order: true },
      });
    }

    if (!paymentRecord && rzpPaymentId) {
      paymentRecord = await prisma.payment.findFirst({
        where: { gatewayPaymentId: rzpPaymentId },
        include: { order: true },
      });
    }

    if (!paymentRecord && notes?.orderId) {
      paymentRecord = await prisma.payment.findUnique({
        where: { orderId: notes.orderId },
        include: { order: true },
      });
    }

    if (!paymentRecord && notes?.paymentId) {
      paymentRecord = await prisma.payment.findUnique({
        where: { id: notes.paymentId },
        include: { order: true },
      });
    }

    if (!paymentRecord) {
      log.warn(
        `[Razorpay Webhook] No matching database payment found for rzpOrderId=${rzpOrderId}, rzpPaymentId=${rzpPaymentId}. Event ignored.`
      );
      return { status: 'not_found', event: eventName };
    }

    // 2. Idempotent state processing
    if (['order.paid', 'payment.captured', 'payment.authorized'].includes(eventName)) {
      if (paymentRecord.status === PaymentStatus.PAID) {
        log.info(`[Razorpay Webhook Idempotency] Payment ${paymentRecord.id} is already PAID. Skipping duplicate processing.`);
        return {
          status: 'already_processed',
          event: eventName,
          orderId: paymentRecord.orderId,
          paymentId: paymentRecord.id,
        };
      }

      await orderService.confirmPayment(paymentRecord.id, 'SUCCESS', rzpPaymentId || `pay_wh_${paymentRecord.id}`);
      return {
        status: 'success',
        event: eventName,
        orderId: paymentRecord.orderId,
        paymentId: paymentRecord.id,
      };
    } else if (['payment.failed'].includes(eventName)) {
      if (paymentRecord.status === PaymentStatus.FAILED) {
        log.info(`[Razorpay Webhook Idempotency] Payment ${paymentRecord.id} is already FAILED. Skipping duplicate processing.`);
        return {
          status: 'already_processed',
          event: eventName,
          orderId: paymentRecord.orderId,
          paymentId: paymentRecord.id,
        };
      }

      if (paymentRecord.status === PaymentStatus.PAID) {
        log.warn(`[Razorpay Webhook Collision] Received payment.failed for already PAID payment ${paymentRecord.id}. Preserving PAID status.`);
        return {
          status: 'ignored_collision',
          event: eventName,
          orderId: paymentRecord.orderId,
          paymentId: paymentRecord.id,
        };
      }

      await orderService.confirmPayment(paymentRecord.id, 'FAILED', rzpPaymentId);
      return {
        status: 'failed_recorded',
        event: eventName,
        orderId: paymentRecord.orderId,
        paymentId: paymentRecord.id,
      };
    }

    return { status: 'unhandled_event', event: eventName };
  }
}

export const paymentService = new PaymentService();
export default paymentService;
