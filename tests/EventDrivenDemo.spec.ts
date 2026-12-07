import { InMemoryOrderRepository } from "../src/Infrastructure/Repositories/InMemoryOrderRepository";
import { FakePaymentGatewayAdapter } from "../src/Infrastructure/Adapters/FakePaymentGatewayAdapter";
import { CreateOrderUseCase } from "../src/Application/UseCases/CreateOrderUseCase";
import { InMemoryEventBus } from "../src/Messaging/InMemoryEventBus";
import { ProcessedEventsStore } from "../src/Messaging/ProcessedEventsStore";
import { InventoryReservationConsumer } from "../src/Messaging/Consumers/InventoryReservationConsumer";
import { CustomerNotificationConsumer } from "../src/Messaging/Consumers/CustomerNotificationConsumer";
import { OrderCreatedEvent } from "../src/Events/OrderCreatedEvent";

describe("Lab 5: Event-Driven Architecture & Consumer Idempotency", () => {
  it("1. Публікація події зі сценарію та асинхронна обробка двома незалежними споживачами", async () => {
    const repo = new InMemoryOrderRepository();
    const payment = new FakePaymentGatewayAdapter();
    const eventBus = new InMemoryEventBus();
    const store = new ProcessedEventsStore();
    const inv = new InventoryReservationConsumer(store);
    const notif = new CustomerNotificationConsumer(store);
    eventBus.subscribe<OrderCreatedEvent>("OrderCreatedEvent", (e) => inv.handle(e));
    eventBus.subscribe<OrderCreatedEvent>("OrderCreatedEvent", (e) => notif.handle(e));

    const useCase = new CreateOrderUseCase(repo, payment, eventBus);
    await useCase.execute({ orderId: "ord-501", customerId: "cust-77", deliveryAddress: "м. Київ, вул. Хрещатик, 22", items: [{ productId: "prod-10", quantity: 2, unitPrice: 1200 }] });
    expect(inv.reservedOrders).toEqual(["ord-501"]);
    expect(notif.sentNotifications).toEqual(["ord-501"]);
  });

  it("2. Ізоляція збоїв: падіння споживача сповіщень не зупиняє склад і не відкочує сценарій", async () => {
    const repo = new InMemoryOrderRepository();
    const payment = new FakePaymentGatewayAdapter();
    const eventBus = new InMemoryEventBus();
    const store = new ProcessedEventsStore();
    const inv = new InventoryReservationConsumer(store);
    const notif = new CustomerNotificationConsumer(store);
    notif.simulateFailure = true;
    eventBus.subscribe<OrderCreatedEvent>("OrderCreatedEvent", (e) => inv.handle(e));
    eventBus.subscribe<OrderCreatedEvent>("OrderCreatedEvent", (e) => notif.handle(e));

    const useCase = new CreateOrderUseCase(repo, payment, eventBus);
    const res = await useCase.execute({ orderId: "ord-502", customerId: "cust-88", deliveryAddress: "м. Львів, пр. Свободи, 10", items: [{ productId: "prod-11", quantity: 1, unitPrice: 3500 }] });
    expect(res.status).toBe("PAID");
    expect(inv.reservedOrders).toEqual(["ord-502"]);
    expect(notif.sentNotifications).toEqual([]);
  });

  it("3. Ідемпотентність: повторна доставка тієї самої події (той самий EventId) пропускається", async () => {
    const eventBus = new InMemoryEventBus();
    const store = new ProcessedEventsStore();
    const inv = new InventoryReservationConsumer(store);
    const notif = new CustomerNotificationConsumer(store);
    eventBus.subscribe<OrderCreatedEvent>("OrderCreatedEvent", (e) => inv.handle(e));
    eventBus.subscribe<OrderCreatedEvent>("OrderCreatedEvent", (e) => notif.handle(e));

    const dup = new OrderCreatedEvent("evt-9999-uuid", "2026-12-07T10:00:00.000Z", "ord-503", "cust-99", 2400, "UAH", [{ productId: "prod-10", quantity: 2, unitPrice: 1200 }]);
    await eventBus.publish(dup);
    await eventBus.publish(dup);
    expect(inv.reservedOrders).toEqual(["ord-503"]);
    expect(notif.sentNotifications).toEqual(["ord-503"]);
  });
});