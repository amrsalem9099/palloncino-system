import { OrderType, OrderStatus } from '../dto/order.dto';

// ==============================================================
// Order Interfaces
// ==============================================================
export interface OrderData {
  id: string;
  customerId: string;
  type: OrderType;
  status: OrderStatus;
  eventDate: Date;
  eventLocation?: string;
  customerNotes?: string;
  rejectionReason?: string;
  cancellationReason?: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}
