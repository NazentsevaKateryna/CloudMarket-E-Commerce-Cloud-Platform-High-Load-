export class ProcessedEventsStore {
  private readonly processedKeys = new Set<string>();
  public hasProcessed(consumerName: string, eventId: string): boolean { return this.processedKeys.has(consumerName + ":" + eventId); }
  public markProcessed(consumerName: string, eventId: string): void { this.processedKeys.add(consumerName + ":" + eventId); }
}