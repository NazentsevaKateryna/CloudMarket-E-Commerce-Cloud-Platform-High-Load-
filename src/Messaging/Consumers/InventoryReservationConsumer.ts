import { OrderCreatedEvent } from '../../Events/OrderCreatedEvent';
import { ProcessedEventsStore } from '../ProcessedEventsStore';

export class CustomerNotificationConsumer {
  public readonly consumerName = 'CustomerNotificationConsumer';
  public readonly sentNotifications: string[] = [];
  public simulateFailure = false;

  constructor(private readonly processedStore: ProcessedEventsStore) {}

  public async handle(event: OrderCreatedEvent): Promise<void> {
    if (this.processedStore.hasProcessed(this.consumerName, event.eventId)) {
      console.log(
        `[${this.consumerName}] Duplicate event skipped: eventId=${event.eventId}`
      );
      return;
    }

    if (this.simulateFailure) {
      throw new Error('SMTP/Push gateway timeout');
    }

    // Зміна стану (фіксація відправленого сповіщення) + запис EventId
    this.sentNotifications.push(event.aggregateId);
    this.processedStore.markProcessed(this.consumerName, event.eventId);

    console.log(
      `[${this.consumerName}] Notification sent to customerId=${event.customerId} for orderId=${event.aggregateId}`
    );
  }
}
