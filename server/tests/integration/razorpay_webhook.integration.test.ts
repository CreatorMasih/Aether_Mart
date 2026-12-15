import request from 'supertest';
import crypto from 'crypto';
import { createApp } from '../../src/config/app.config';
import { prisma } from '../../src/config/database.config';
import { UserRole, OrderStatus, PaymentStatus, PaymentMethod } from '@prisma/client';

const app = createApp();
const WEBHOOK_SECRET = 'test_webhook_secret';

describe('Razorpay Webhook Integration Tests', () => {
  let testUserId: string;
  let testCustomerId: string;
  let testMerchantId: string;
  let testStoreId: string;
  let testAddressId: string;
  let testOrderId: string;
  let testPaymentId: string;
  const rzpOrderId = 'rzp_test_order_wh_123';

  beforeAll(async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;

    // Clean test records
    await prisma.payment.deleteMany({ where: { gatewayOrderId: rzpOrderId } });

    const ts = Date.now().toString().slice(-8);
    const testPhone = `+9199${ts}`;
    const testEmail = `razorpay_wh_${ts}@example.com`;

    // Create test user & customer
    const user = await prisma.user.create({
      data: {
        phone: testPhone,
        email: testEmail,
        role: UserRole.CUSTOMER,
        isVerified: true,
      },
    });
    testUserId = user.id;

    const customer = await prisma.customer.create({
      data: {
        userId: testUserId,
        fullName: 'Razorpay Test Customer',
      },
    });
    testCustomerId = customer.id;

    // Merchant & Store
    const merchantUser = await prisma.user.create({
      data: {
        email: `razorpay_merchant_${ts}@example.com`,
        role: UserRole.SHOPKEEPER,
      },
    });
    const merchant = await prisma.merchant.create({
      data: {
        userId: merchantUser.id,
        fullName: 'Test Merchant',
        isApproved: true,
      },
    });
    testMerchantId = merchant.id;

    const store = await prisma.store.create({
      data: {
        merchantId: testMerchantId,
        name: 'Razorpay Test Store',
        address: 'Mahasamund Market',
        latitude: 21.1085,
        longitude: 82.0965,
        isOpen: true,
      },
    });
    testStoreId = store.id;

    // Address
    const address = await prisma.address.create({
      data: {
        userId: testUserId,
        receiverName: 'Test Receiver',
        receiverPhone: '+919876543210',
        streetAddress: 'Main Road',
        city: 'Mahasamund',
        postalCode: '493445',
        latitude: 21.1085,
        longitude: 82.0965,
      },
    });
    testAddressId = address.id;

    // Order & Payment
    const order = await prisma.order.create({
      data: {
        orderNumber: `ORD-WH-${Date.now()}`,
        customerId: testCustomerId,
        storeId: testStoreId,
        addressId: testAddressId,
        status: OrderStatus.PLACED,
        paymentMethod: PaymentMethod.RAZORPAY,
        paymentStatus: PaymentStatus.PENDING,
        subtotal: 100,
        tax: 5,
        deliveryFee: 15,
        handlingFee: 5,
        totalAmount: 125,
      },
    });
    testOrderId = order.id;

    const payment = await prisma.payment.create({
      data: {
        orderId: testOrderId,
        amount: 125,
        method: 'RAZORPAY',
        status: PaymentStatus.PENDING,
        gatewayOrderId: rzpOrderId,
      },
    });
    testPaymentId = payment.id;

    // Create dummy OrderItem for test order
    const product = await prisma.product.create({
      data: {
        storeId: testStoreId,
        categoryId: (await prisma.category.findFirst())?.id || (await prisma.category.create({ data: { name: 'Test Cat', slug: `cat-${ts}` } })).id,
        name: 'Test Product',
        description: 'Test Description',
        price: 100,
        sku: `SKU-${ts}`,
        unit: 'piece',
      },
    });

    await prisma.orderItem.create({
      data: {
        orderId: testOrderId,
        productId: product.id,
        productName: product.name,
        quantity: 1,
        unitPrice: 100,
      },
    });
  });

  afterAll(async () => {
    try {
      await prisma.payment.deleteMany({ where: { id: testPaymentId } });
      await prisma.order.deleteMany({ where: { id: testOrderId } });
      await prisma.address.deleteMany({ where: { id: testAddressId } });
      await prisma.store.deleteMany({ where: { id: testStoreId } });
      await prisma.merchant.deleteMany({ where: { id: testMerchantId } });
      await prisma.customer.deleteMany({ where: { id: testCustomerId } });
      await prisma.user.deleteMany({ where: { id: testUserId } });
    } catch (e) {
      // Ignore cleanup error
    }
  });

  const createSignature = (payloadObj: any): string => {
    const rawStr = JSON.stringify(payloadObj);
    return crypto.createHmac('sha256', WEBHOOK_SECRET).update(rawStr).digest('hex');
  };

  test('a. Should reject webhook with invalid signature (HTTP 400)', async () => {
    const payload = {
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_invalid_123',
            order_id: rzpOrderId,
            amount: 12500,
            status: 'captured',
          },
        },
      },
    };

    const res = await request(app)
      .post('/api/v1/payments/razorpay/webhook')
      .set('x-razorpay-signature', 'invalid_signature_hash_123')
      .send(payload);

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('b. Should accept valid signature and finalize payment as PAID (HTTP 200)', async () => {
    const payload = {
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_valid_999',
            order_id: rzpOrderId,
            amount: 12500,
            status: 'captured',
          },
        },
      },
    };

    const signature = createSignature(payload);

    const res = await request(app)
      .post('/api/v1/payments/razorpay/webhook')
      .set('x-razorpay-signature', signature)
      .send(payload);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('success');

    // DB verify
    const dbPayment = await prisma.payment.findUnique({ where: { id: testPaymentId } });
    expect(dbPayment?.status).toBe(PaymentStatus.PAID);
    expect(dbPayment?.gatewayPaymentId).toBe('pay_valid_999');

    const dbOrder = await prisma.order.findUnique({ where: { id: testOrderId } });
    expect(dbOrder?.paymentStatus).toBe(PaymentStatus.PAID);
  });

  test('c & d. Should handle duplicate webhook event idempotently for already-paid order', async () => {
    const payload = {
      event: 'order.paid',
      payload: {
        payment: {
          entity: {
            id: 'pay_valid_999',
            order_id: rzpOrderId,
            amount: 12500,
            status: 'captured',
          },
        },
      },
    };

    const signature = createSignature(payload);

    const res = await request(app)
      .post('/api/v1/payments/razorpay/webhook')
      .set('x-razorpay-signature', signature)
      .send(payload);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('already_processed');
  });

  test('e. Should process payment.failed event for pending order', async () => {
    // Create new failed test order
    const failedOrder = await prisma.order.create({
      data: {
        orderNumber: `ORD-FAIL-${Date.now()}`,
        customerId: testCustomerId,
        storeId: testStoreId,
        addressId: testAddressId,
        status: OrderStatus.PLACED,
        paymentMethod: PaymentMethod.RAZORPAY,
        paymentStatus: PaymentStatus.PENDING,
        subtotal: 50,
        tax: 2,
        deliveryFee: 10,
        handlingFee: 2,
        totalAmount: 64,
      },
    });

    const failedRzpOrderId = `rzp_test_failed_${Date.now()}`;
    const failedPayment = await prisma.payment.create({
      data: {
        orderId: failedOrder.id,
        amount: 64,
        method: 'RAZORPAY',
        status: PaymentStatus.PENDING,
        gatewayOrderId: failedRzpOrderId,
      },
    });

    const payload = {
      event: 'payment.failed',
      payload: {
        payment: {
          entity: {
            id: 'pay_failed_000',
            order_id: failedRzpOrderId,
            amount: 6400,
            status: 'failed',
          },
        },
      },
    };

    const signature = createSignature(payload);

    const res = await request(app)
      .post('/api/v1/payments/razorpay/webhook')
      .set('x-razorpay-signature', signature)
      .send(payload);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('failed_recorded');

    // DB verify
    const dbPayment = await prisma.payment.findUnique({ where: { id: failedPayment.id } });
    expect(dbPayment?.status).toBe(PaymentStatus.FAILED);

    const dbOrder = await prisma.order.findUnique({ where: { id: failedOrder.id } });
    expect(dbOrder?.status).toBe(OrderStatus.CANCELLED);

    // Cleanup failed test records
    await prisma.payment.delete({ where: { id: failedPayment.id } });
    await prisma.order.delete({ where: { id: failedOrder.id } });
  });
});
