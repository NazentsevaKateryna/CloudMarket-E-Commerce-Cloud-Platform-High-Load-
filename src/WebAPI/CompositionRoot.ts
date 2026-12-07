import { InMemoryOrderRepository } from "../Infrastructure/Repositories/InMemoryOrderRepository";
import { FakePaymentGatewayAdapter } from "../Infrastructure/Adapters/FakePaymentGatewayAdapter";
import { CreateOrderUseCase } from "../Application/UseCases/CreateOrderUseCase";
import { OrderController } from "./Controllers/OrderController";
import { InMemoryEventBus } from "../Messaging/InMemoryEventBus";
import { ProcessedEventsStore } from "../Messaging/ProcessedEventsStore";
import { InventoryReservationConsumer } from "../Messaging/Consumers/InventoryReservationConsumer";
import { CustomerNotificationConsumer } from "../Messaging/Consumers/CustomerNotificationConsumer";

export class ServiceContainer {
  private static inMemoryOrderRepo = new InMemoryOrderRepository();
  private static eventBus = new InMemoryEventBus();
  private static processedEventsStore = new ProcessedEventsStore();
  private static isInitialized = false;

  public static readonly inventoryConsumer = new InventoryReservationConsumer(ServiceContainer.processedEventsStore);
  public static readonly notificationConsumer = new CustomerNotificationConsumer(ServiceContainer.processedEventsStore);

  public static initializeMessaging(): void {
    if (this.isInitialized) return;
    this.eventBus.subscribe("OrderCreatedEvent", (e) => this.inventoryConsumer.handle(e));
    this.eventBus.subscribe("OrderCreatedEvent", (e) => this.notificationConsumer.handle(e));
    this.isInitialized = true;
  }

  public static getEventBus(): InMemoryEventBus { this.initializeMessaging(); return this.eventBus; }
  public static getPaymentGateway(): FakePaymentGatewayAdapter { return new FakePaymentGatewayAdapter(); }
  public static getCreateOrderUseCase(): CreateOrderUseCase { return new CreateOrderUseCase(this.inMemoryOrderRepo, this.getPaymentGateway(), this.getEventBus()); }
  public static getOrderController(): OrderController { return new OrderController(this.getCreateOrderUseCase()); }
}