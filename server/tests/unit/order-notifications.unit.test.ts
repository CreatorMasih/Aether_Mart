import { describe, it, expect, vi, beforeEach } from 'vitest';
import { OrderEvent, orderEventEmitter } from '../../src/common/events/order-event.emitter';
import { buildCustomerOrderNotification } from '../../src/socket/socket.gateway';
import { riderRepository } from '../../src/modules/rider/rider.repository';
import { riderService } from '../../src/modules/rider/rider.service';
import { DeliveryStatus } from '@prisma/client';

describe('Order & Delivery Milestone Notifications', () => {
  const sampleOrder = {
    id: 'order-123',
    orderNumber: 'ORD-1001',
    status: 'READY_FOR_PICKUP',
    customerId: 'cust-1',
    storeId: 'store-1',
    store: { name: 'Mahasamund Fresh Mart' },
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('builds clear milestone titles and bodies for every customer stage', () => {
    const confirmed = buildCustomerOrderNotification(OrderEvent.CONFIRMED, sampleOrder);
    expect(confirmed?.title).toBe('Order Confirmed');
    expect(confirmed?.body).toContain('Mahasamund Fresh Mart');

    const packing = buildCustomerOrderNotification(OrderEvent.PACKING, sampleOrder);
    expect(packing?.milestone).toBe('PACKING');

    const ready = buildCustomerOrderNotification(OrderEvent.READY_FOR_PICKUP, sampleOrder);
    expect(ready?.milestone).toBe('READY_FOR_PICKUP');

    const assigned = buildCustomerOrderNotification(OrderEvent.RIDER_ASSIGNED, sampleOrder, {
      riderName: 'Raju Rider',
    });
    expect(assigned?.title).toBe('Rider Assigned');
    expect(assigned?.body).toContain('Raju Rider');

    const arrivedStore = buildCustomerOrderNotification(OrderEvent.RIDER_ARRIVED_STORE, sampleOrder, {
      riderName: 'Raju Rider',
    });
    expect(arrivedStore?.title).toBe('Rider Reached Store');
    expect(arrivedStore?.body).toContain('arrived at Mahasamund Fresh Mart');

    const pickedUp = buildCustomerOrderNotification(OrderEvent.OUT_FOR_DELIVERY, sampleOrder, {
      riderName: 'Raju Rider',
    });
    expect(pickedUp?.soundPriority).toBe('urgent');
    expect(pickedUp?.body).toContain('has left Mahasamund Fresh Mart');

    const arrivedCustomer = buildCustomerOrderNotification(OrderEvent.RIDER_ARRIVED_CUSTOMER, sampleOrder, {
      riderName: 'Raju Rider',
    });
    expect(arrivedCustomer?.soundPriority).toBe('urgent');
    expect(arrivedCustomer?.title).toBe('Rider Arrived at Your Location');

    const delivered = buildCustomerOrderNotification(OrderEvent.DELIVERED, sampleOrder);
    expect(delivered?.title).toBe('Order Delivered');

    const cancelled = buildCustomerOrderNotification(OrderEvent.CANCELLED, sampleOrder);
    expect(cancelled?.title).toBe('Order Cancelled');
    expect(cancelled?.soundPriority).toBe('urgent');
  });

  it('returns null for internal-only PLACED event on customer channel', () => {
    expect(buildCustomerOrderNotification(OrderEvent.PLACED, sampleOrder)).toBeNull();
  });

  it('emits RIDER_ARRIVED_STORE and RIDER_ARRIVED_CUSTOMER with rider metadata', async () => {
    const emitSpy = vi.spyOn(orderEventEmitter, 'emitEvent');
    vi.spyOn(riderRepository, 'findRiderByUserId').mockResolvedValue({
      id: 'rider-1',
      fullName: 'Raju Rider',
    } as any);
    vi.spyOn(riderRepository, 'findActiveAssignment')
      .mockResolvedValueOnce({ id: 'ass-1', status: DeliveryStatus.ACCEPTED } as any)
      .mockResolvedValueOnce({ id: 'ass-1', status: DeliveryStatus.PICKED_UP } as any);
    vi.spyOn(riderRepository.prisma.order, 'findUnique').mockResolvedValue(sampleOrder as any);

    await riderService.markArrivedAtStore('user-rider-1', 'order-123');
    expect(emitSpy).toHaveBeenCalledWith(OrderEvent.RIDER_ARRIVED_STORE, {
      order: sampleOrder,
      extra: { riderId: 'rider-1', riderName: 'Raju Rider', assignmentId: 'ass-1' },
    });

    await riderService.markArrivedAtCustomer('user-rider-1', 'order-123');
    expect(emitSpy).toHaveBeenCalledWith(OrderEvent.RIDER_ARRIVED_CUSTOMER, {
      order: sampleOrder,
      extra: { riderId: 'rider-1', riderName: 'Raju Rider', assignmentId: 'ass-1' },
    });
  });
});
