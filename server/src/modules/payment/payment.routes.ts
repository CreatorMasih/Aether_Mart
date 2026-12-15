import { Router } from 'express';
import { paymentController } from './payment.controller';

const router = Router();

// Razorpay Webhook Callback route (no auth header needed — signature verified via HMAC SHA256)
router.post('/razorpay/webhook', paymentController.handleRazorpayWebhook);

export default router;
