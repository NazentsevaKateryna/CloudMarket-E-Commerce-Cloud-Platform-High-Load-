import { IDomainEvent } from '../../Events/IDomainEvent';

export interface IEventPublisher {
  publish<TEvent extends IDomainEvent>(event: TEvent): Promise<void>;
}
