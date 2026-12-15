import { Request, Response, NextFunction } from 'express';
import { paymentService } from './payment.service';
import { sendSuccess, sendError, HttpStatus, ErrorCodes } from '../../utils/response.util';

export class PaymentController {
  /**
   * Handles incoming Razorpay webhook POST events.
   * Endpoint: POST /api/v1/payments/razorpay/webhook and POST /api/payments/razorpay/webhook
   */
  public handleRazorpayWebhook = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const signature = req.headers['x-razorpay-signature'] as string;
      const rawBody = (req as any).rawBody || (typeof req.body === 'string' ? req.body : JSON.stringify(req.body));

      const result = await paymentService.handleWebhook(rawBody, signature, req.body);
      sendSuccess(res, result, 'Razorpay webhook processed successfully');
    } catch (error) {
      next(error);
    }
  };
}

export const paymentController = new PaymentController();
export default paymentController;
