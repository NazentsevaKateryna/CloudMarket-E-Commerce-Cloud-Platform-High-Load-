import { IDomainEvent } from './IDomainEvent';

export interface OrderCreatedItemPayload {
  readonly productId: string;
  readonly quantity: number;
  readonly unitPrice: number;
}

export class OrderCreatedEvent implements IDomainEvent {
  public readonly eventType = 'OrderCreatedEvent';

  constructor(
    public readonly eventId: string,
    public readonly occurredAt: string,
    public readonly aggregateId: string, // orderId
    public readonly customerId: string,
    public readonly totalAmount: number,
    public readonly currency: string,
    public readonly items: ReadonlyArray<OrderCreatedItemPayload>
  ) {}
}
