import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import notificationService from '../services/notification.service';
import { sendSuccess, sendError, HttpStatus, ErrorCodes } from '../../utils/response.util';

const router = Router();

router.use(authenticate);

/**
 * GET /api/notifications — Retrieve notifications for the current user
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      sendError(res, 'Authentication required', HttpStatus.UNAUTHORIZED, ErrorCodes.TOKEN_MISSING);
      return;
    }
    const list = await notificationService.getUserNotifications(userId);
    sendSuccess(res, list, 'Notifications retrieved successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/notifications/read-all — Mark all notifications as read
 */
router.put('/read-all', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      sendError(res, 'Authentication required', HttpStatus.UNAUTHORIZED, ErrorCodes.TOKEN_MISSING);
      return;
    }
    await notificationService.markAllAsRead(userId);
    sendSuccess(res, { success: true }, 'All notifications marked as read');
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/notifications/:id/read — Mark a single notification as read
 */
router.put('/:id/read', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      sendError(res, 'Authentication required', HttpStatus.UNAUTHORIZED, ErrorCodes.TOKEN_MISSING);
      return;
    }
    await notificationService.markAsRead(req.params.id as string, userId);
    sendSuccess(res, { success: true }, 'Notification marked as read');
  } catch (error) {
    next(error);
  }
});

export default router;
