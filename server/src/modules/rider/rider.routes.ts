import { Router } from 'express';
import { riderController } from './rider.controller';
import { authenticate } from '../../common/middlewares/auth.middleware';
import { requireRider } from '../../common/middlewares/role.middleware';

const router = Router();

// Apply auth + rider role guards globally to all rider endpoints
router.use(authenticate);
router.use(requireRider);

// Heartbeat, Profile & Earnings
router.put('/profile', riderController.updateProfile);
router.post('/heartbeat', riderController.heartbeat);
router.get('/earnings', riderController.getEarnings);
router.post('/payout', riderController.requestPayout);

// Job Discovery & Assignments
router.get('/deliveries/available', riderController.getAvailableDeliveries);
router.get('/assignments', riderController.getAssignments);

// Delivery Actions
router.post('/deliveries/:orderId/accept', riderController.acceptDelivery);
router.post('/deliveries/:orderId/arrived-store', riderController.markArrivedAtStore);
router.post('/deliveries/:orderId/pickup', riderController.confirmPickup);
router.post('/deliveries/:orderId/arrived-customer', riderController.markArrivedAtCustomer);
router.post('/deliveries/:orderId/complete', riderController.confirmDelivery);

// Notifications
router.get('/notifications', riderController.getNotifications);
router.put('/notifications/:id/read', riderController.markNotificationRead);

export default router;
