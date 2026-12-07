import { IDomainEvent } from '../Events/IDomainEvent';
import { IEventPublisher } from '../Application/Ports/IEventPublisher';

export type EventHandler<TEvent extends IDomainEvent> = (event: TEvent) => Promise<void>;

export interface IEventBus extends IEventPublisher {
  subscribe<TEvent extends IDomainEvent>(eventType: string, handler: EventHandler<TEvent>): void;
}
