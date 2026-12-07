import { IDomainEvent } from '../Events/IDomainEvent';
import { EventHandler, IEventBus } from './IEventBus';

export class InMemoryEventBus implements IEventBus {
  private readonly handlers = new Map<string, Array<EventHandler<any>>>();

  public subscribe<TEvent extends IDomainEvent>(
    eventType: string,
    handler: EventHandler<TEvent>
  ): void {
    const existing = this.handlers.get(eventType) ?? [];
    existing.push(handler);
    this.handlers.set(eventType, existing);
  }

  public async publish<TEvent extends IDomainEvent>(event: TEvent): Promise<void> {
    const subscribers = this.handlers.get(event.eventType) ?? [];
    console.log(
      `[EventBus] Published ${event.eventType} (eventId=${event.eventId}, aggregateId=${event.aggregateId}) -> subscribers=${subscribers.length}`
    );

    // Асинхронний запуск усіх підписників поза основним стеком виклику сценарію
    await new Promise<void>((resolve) => {
      setImmediate(async () => {
        await Promise.allSettled(
          subscribers.map(async (handler) => {
            try {
              await handler(event);
            } catch (err: any) {
              console.error(
                `[EventBus] Subscriber error on ${event.eventType} (eventId=${event.eventId}): ${err.message}`
              );
            }
          })
        );
        resolve();
      });
    });
  }
}
