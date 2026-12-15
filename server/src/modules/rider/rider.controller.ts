import { Request, Response, NextFunction } from 'express';
import { riderService } from './rider.service';
import { riderRepository } from './rider.repository';
import { sendSuccess, sendError, HttpStatus, ErrorCodes } from '../../utils/response.util';
import { 
  updateRiderProfileSchema, 
  riderHeartbeatSchema, 
  confirmPickupSchema, 
  confirmDeliverySchema 
} from './rider.validator';

export class RiderController {
  public updateProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        sendError(res, 'Authentication required', HttpStatus.UNAUTHORIZED, ErrorCodes.TOKEN_MISSING);
        return;
      }

      const parsedBody = updateRiderProfileSchema.parse(req.body);
      const result = await riderService.updateRiderProfile(userId, parsedBody);

      sendSuccess(res, result, 'Rider profile updated successfully');
    } catch (error) {
      next(error);
    }
  };

  public heartbeat = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        sendError(res, 'Authentication required', HttpStatus.UNAUTHORIZED, ErrorCodes.TOKEN_MISSING);
        return;
      }

      const parsedBody = riderHeartbeatSchema.parse(req.body);
      const result = await riderService.saveHeartbeat(userId, parsedBody);

      sendSuccess(res, result, 'Heartbeat and coordinates logged successfully');
    } catch (error) {
      next(error);
    }
  };

  public getAvailableDeliveries = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        sendError(res, 'Authentication required', HttpStatus.UNAUTHORIZED, ErrorCodes.TOKEN_MISSING);
        return;
      }

      const latRaw = (req.query.lat || req.query.latitude) as string | undefined;
      const lngRaw = (req.query.lng || req.query.longitude) as string | undefined;
      const lat = latRaw ? parseFloat(latRaw) : undefined;
      const lng = lngRaw ? parseFloat(lngRaw) : undefined;

      const deliveries = await riderService.findAvailableDeliveries(userId, lat, lng);
      sendSuccess(res, deliveries, 'Available delivery shipments retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  public getAssignments = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        sendError(res, 'Authentication required', HttpStatus.UNAUTHORIZED, ErrorCodes.TOKEN_MISSING);
        return;
      }

      const rider = await riderRepository.findRiderByUserId(userId);
      if (!rider) {
        sendError(res, 'Rider profile not found', HttpStatus.NOT_FOUND, ErrorCodes.NOT_FOUND);
        return;
      }

      const history = await riderRepository.findRiderAssignments(rider.id);
      sendSuccess(res, history, 'Rider delivery assignments retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  public acceptDelivery = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        sendError(res, 'Authentication required', HttpStatus.UNAUTHORIZED, ErrorCodes.TOKEN_MISSING);
        return;
      }

      const orderId = req.params.orderId as string;
      const assignment = await riderService.acceptDelivery(userId, orderId);

      sendSuccess(res, assignment, 'Delivery assignment accepted');
    } catch (error) {
      next(error);
    }
  };

  public markArrivedAtStore = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        sendError(res, 'Authentication required', HttpStatus.UNAUTHORIZED, ErrorCodes.TOKEN_MISSING);
        return;
      }

      const orderId = req.params.orderId as string;
      const result = await riderService.markArrivedAtStore(userId, orderId);

      sendSuccess(res, result, 'Store arrival recorded and customer notified');
    } catch (error) {
      next(error);
    }
  };

  public markArrivedAtCustomer = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        sendError(res, 'Authentication required', HttpStatus.UNAUTHORIZED, ErrorCodes.TOKEN_MISSING);
        return;
      }

      const orderId = req.params.orderId as string;
      const result = await riderService.markArrivedAtCustomer(userId, orderId);

      sendSuccess(res, result, 'Customer arrival recorded and customer notified');
    } catch (error) {
      next(error);
    }
  };

  public confirmPickup = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        sendError(res, 'Authentication required', HttpStatus.UNAUTHORIZED, ErrorCodes.TOKEN_MISSING);
        return;
      }

      const orderId = req.params.orderId as string;
      const { pickupOtp } = confirmPickupSchema.parse(req.body);
      const assignment = await riderService.confirmPickup(userId, orderId, pickupOtp);

      sendSuccess(res, assignment, 'Pickup confirmed. Shipment out for delivery');
    } catch (error) {
      next(error);
    }
  };

  public confirmDelivery = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        sendError(res, 'Authentication required', HttpStatus.UNAUTHORIZED, ErrorCodes.TOKEN_MISSING);
        return;
      }

      const orderId = req.params.orderId as string;
      const { deliveryOtp } = confirmDeliverySchema.parse(req.body);
      const assignment = await riderService.confirmDelivery(userId, orderId, deliveryOtp);

      sendSuccess(res, assignment, 'Delivery confirmed successfully');
    } catch (error) {
      next(error);
    }
  };

  public getEarnings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        sendError(res, 'Authentication required', HttpStatus.UNAUTHORIZED, ErrorCodes.TOKEN_MISSING);
        return;
      }

      const stats = await riderService.getEarnings(userId);
      sendSuccess(res, stats, 'Rider earnings metrics retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  public requestPayout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        sendError(res, 'Authentication required', HttpStatus.UNAUTHORIZED, ErrorCodes.TOKEN_MISSING);
        return;
      }

      const payout = await riderService.requestPayout(userId);
      sendSuccess(res, payout, 'Rider wallet balance payout processed successfully');
    } catch (error) {
      next(error);
    }
  };

  public getNotifications = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        sendError(res, 'Authentication required', HttpStatus.UNAUTHORIZED, ErrorCodes.TOKEN_MISSING);
        return;
      }

      const notifications = await riderService.getNotifications(userId);
      sendSuccess(res, notifications, 'Rider notifications retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  public markNotificationRead = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        sendError(res, 'Authentication required', HttpStatus.UNAUTHORIZED, ErrorCodes.TOKEN_MISSING);
        return;
      }

      const notificationId = req.params.id as string;
      await riderService.markNotificationRead(userId, notificationId);
      sendSuccess(res, { success: true }, 'Notification marked as read');
    } catch (error) {
      next(error);
    }
  };
}

export const riderController = new RiderController();
export default riderController;
