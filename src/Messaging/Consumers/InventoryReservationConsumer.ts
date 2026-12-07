import { OrderCreatedEvent } from '../../Events/OrderCreatedEvent';
import { ProcessedEventsStore } from '../ProcessedEventsStore';

export class InventoryReservationConsumer {
  public readonly consumerName = 'InventoryReservationConsumer';
  public readonly reservedOrders: string[] = [];

  constructor(private readonly processedStore: ProcessedEventsStore) {}

  public async handle(event: OrderCreatedEvent): Promise<void> {
    if (this.processedStore.hasProcessed(this.consumerName, event.eventId)) {
      console.log(
        `[${this.consumerName}] Duplicate event skipped: eventId=${event.eventId}`
      );
      return;
    }

    // Зміна стану (резервування товарів на складі) + фіксація EventId
    this.reservedOrders.push(event.aggregateId);
    this.processedStore.markProcessed(this.consumerName, event.eventId);

    console.log(
      `[${this.consumerName}] Stock reserved for orderId=${event.aggregateId}, items=${event.items.length}`
    );
  }
}
