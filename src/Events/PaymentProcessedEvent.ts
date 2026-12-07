import { IDomainEvent } from './IDomainEvent';

export class PaymentProcessedEvent implements IDomainEvent {
  public readonly eventType = 'PaymentProcessedEvent';

  constructor(
    public readonly eventId: string,
    public readonly occurredAt: string,
    public readonly aggregateId: string, // orderId
    public readonly transactionId: string,
    public readonly paidAmount: number,
    public readonly currency: string
  ) {}
}
