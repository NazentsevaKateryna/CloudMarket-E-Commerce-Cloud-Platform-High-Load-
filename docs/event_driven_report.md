# Звіт про виконання лабораторної роботи №5
## Тема: Подійно-орієнтована взаємодія компонентів (EDA)

**Студент:** Назенцева Катерина  
**Група:** 3ПР ПІ  
**Тег у репозиторії:** `lr5`  
**Посилання на репозиторій:** https://github.com/NazentsevaKateryna/CloudMarket-E-Commerce-Cloud-Platform-High-Load-  

---

### 1. Каталог подій

| Назва події | Видавець (Publisher) | Споживачі (Subscribers) | Поля корисного навантаження |
| :--- | :--- | :--- | :--- |
| `OrderCreatedEvent` | `CreateOrderUseCase` (`src/Application`) | 1. `InventoryReservationConsumer`<br>2. `CustomerNotificationConsumer` | `eventId` (UUID), `eventType`, `occurredAt` (UTC), `aggregateId` (`orderId`), `customerId`, `totalAmount`, `currency`, `items[]` |
| `PaymentProcessedEvent` | Платіжний адаптер / білінг-модуль | 1. Сервіс оновлення статусу замовлення<br>2. Сервіс фіскалізації чеків | `eventId` (UUID), `eventType`, `occurredAt` (UTC), `aggregateId` (`orderId`), `transactionId`, `paidAmount`, `currency` |

---

### 2. Транспорт

* **Обраний варіант:** **Варіант Б — In-Memory шина подій (`src/Messaging/InMemoryEventBus.ts`)**.
* **Обґрунтування вибору:** забезпечує асинхронну доставку подій поза стеком виклику основного бізнес-сценарію (через чергу подій Node.js `setImmediate`) без розгортання зовнішніх брокерів у середовищі тестування, зберігаючи повну ізоляцію ядра.
* **Топологія:** **Broker Topology**. Видавець передає подію у порт `IEventPublisher` і не знає про кількість та реалізацію споживачів. Підписники реєструються незалежно в `CompositionRoot.ts`, а збої ізолюються через `Promise.allSettled`.

---

### 3. Видавець і споживачі

* **Видавець:** `CreateOrderUseCase` (`src/Application/UseCases/CreateOrderUseCase.ts`) після збереження `Order` формує `OrderCreatedEvent` і передає його у порт `IEventPublisher`.
* **Споживачі:**
  1. `InventoryReservationConsumer` — резервує замовлені товарні позиції (`reservedOrders`).
  2. `CustomerNotificationConsumer` — формує та фіксує відправлення сповіщення клієнту (`sentNotifications`).

---

### 4. Ідемпотентність

* **Сховище оброблених EventId:** клас `ProcessedEventsStore` (`src/Messaging/ProcessedEventsStore.ts`) на базі `Set<string>` із ключем `${consumerName}:${eventId}`.
* **Пропуск дубліката:** перед зміною стану споживач перевіряє `hasProcessed()`; при повторній доставці записує повідомлення у лог і завершує роботу без повторної зміни стану.

```text
[EventBus] Published OrderCreatedEvent (eventId=evt-9999-uuid, aggregateId=ord-503) -> subscribers=2
[InventoryReservationConsumer] Stock reserved for orderId=ord-503, items=1
[CustomerNotificationConsumer] Notification sent to customerId=cust-99 for orderId=ord-503
[EventBus] Published OrderCreatedEvent (eventId=evt-9999-uuid, aggregateId=ord-503) -> subscribers=2
[InventoryReservationConsumer] Duplicate event skipped: eventId=evt-9999-uuid
[CustomerNotificationConsumer] Duplicate event skipped: eventId=evt-9999-uuid
```
