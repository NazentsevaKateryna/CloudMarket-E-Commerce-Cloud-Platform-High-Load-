# Architectural Design Document (ADD)
## Система: CloudMarket — E-Commerce Cloud Platform (High-Load Маркетплейс)

**Студент:** Назенцева Катерина  
**Група:** 3ПР ПІ  
**Тег у репозиторії:** `lr6`  
**Посилання на репозиторій:** https://github.com/NazentsevaKateryna/CloudMarket-E-Commerce-Cloud-Platform-High-Load-  

---

### 1. Вступ та цілі системи
* **Мета системи:** побудова відмовостійкої, модульної та розширюваної підсистеми оформлення й обробки замовлень для високонавантаженого маркетплейсу CloudMarket.
* **Ключові бізнес-цілі:**
  1. Гарантована цілісність даних під час створення та оплати замовлення.
  2. Слабка зв'язаність між прийомом замовлення та побічними процесами (резервування складу, сповіщення клієнта).
  3. Можливість незалежного тестування ядра без зовнішньої інфраструктури.

---

### 2. Архітектурні обмеження та NFR (ISO 25010)
| ID | Атрибут якості (ISO 25010) | Вимога / Метрика | Як забезпечується в архітектурі (Розділи 4 та 7) |
| :--- | :--- | :--- | :--- |
| **NFR-1** | **Maintainability (Модифікованість)** | Додавання нового обробника подій без зміни бізнес-ядра | Clean Architecture (ЛР №4) + Broker Topology через `IEventPublisher` (Розділ 4) |
| **NFR-2** | **Reliability (Надійність / Ідемпотентність)** | Повторна доставка події не створює дублікатів бронювання чи листів | Перевірка `eventId` у `ProcessedEventsStore` перед зміною стану (Розділ 4, 6) |
| **NFR-3** | **Fault Tolerance (Відмовостійкість)** | Збій каналу сповіщень не блокує оформлення замовлення | Асинхронна публікація через `setImmediate` та ізоляція `Promise.allSettled` (Розділ 6) |
| **NFR-4** | **Portability (Переносність)** | Відтворюваний запуск на будь-якому хості | Контейнеризація `cloudmarket-order-service` у Docker Compose (Розділ 7, ADR-002) |

---

### 3. Контекст та межі системи (C4 Level 1)
* **Основна система:** `cloudmarket-order-service` — приймає запити на оформлення замовлень, валідує доменні інваріанти, проводить оплату та публікує доменні події.
* **Користувачі:** Покупець / Клієнтський фронтенд (взаємодія через REST API по HTTPS, порт 3000).
* **Зовнішні системи:**
  1. *External Payment Gateway* — авторизація та списання коштів (вихідний порт `IPaymentGatewayPort`, HTTPS/443).
  2. *External Email/Push Provider* — доставка сповіщень клієнтам (викликається споживачем `CustomerNotificationConsumer`).

---

### 4. Архітектурна стратегія та ADR
* **Архітектурний стиль:** Clean Architecture (4 концентричні шари: `Domain`, `Application`, `Infrastructure`, `WebAPI`) у поєднанні з Event-Driven Architecture (Broker Topology).
* **Реєстр архітектурних рішень (ADR):**
  * `docs/adrs/` (ЛР №1) — базові рішення щодо вибору технологічного стеку TypeScript/Node.js та розділення відповідальності.
  * [ADR-002: Вибір топології розгортання](docs/adrs/adr-002-deployment-topology.md) — вибір контейнеризованого сервісу `cloudmarket-order-service` на базі Docker Engine та `docker-compose.yml`.

---

### 5. Структурні діаграми
* **Шари ядра (`src/`):**
  * `src/Domain`: сутність `Order`, Value Object `Money`, виняток `OrderDomainException`, інтерфейс `IOrderRepository`.
  * `src/Application`: сценарій `CreateOrderUseCase`, DTO, вихідні порти `IPaymentGatewayPort` та `IEventPublisher`.
  * `src/Events`: незмінні події `OrderCreatedEvent` та `PaymentProcessedEvent`.
  * `src/Messaging`: `InMemoryEventBus`, `ProcessedEventsStore` та незалежні споживачі `InventoryReservationConsumer`, `CustomerNotificationConsumer`.
  * `src/WebAPI`: `OrderController` та точка складання `CompositionRoot.ts`.

---

### 6. Динаміка взаємодії
* **Контракти API (ЛР №3):** специфікації REST (`api/openapi.yaml`) та внутрішніх сервісів (`api/service.proto`).
* **Потоки виконання (Sequence & EDA):**
  1. `OrderController` передає `CreateOrderCommand` у `CreateOrderUseCase`.
  2. Ядро створює `Order`, виконує оплату через `IPaymentGatewayPort` і зберігає агрегат у `IOrderRepository`.
  3. `CreateOrderUseCase` передає `OrderCreatedEvent` (з унікальним `eventId`) у порт `IEventPublisher`.
  4. `InMemoryEventBus` асинхронно доставляє подію споживачам `InventoryReservationConsumer` та `CustomerNotificationConsumer`, кожен із яких перевіряє `ProcessedEventsStore` для гарантії ідемпотентності.

---

### 7. Фізична архітектура (UML Deployment Diagram)
Джерело діаграми збережено у [docs/diagrams/deployment_diagram.puml](docs/diagrams/deployment_diagram.puml).

```plantuml
@startuml deployment_diagram
node "Cloud VM / Developer Host <<device>>" as host {
  node "Docker Engine <<executionEnvironment>>" as docker {
    node "cloudmarket-order-service (Node.js 20 Runtime) <<executionEnvironment>>" as container {
      artifact "docker-compose.yml <<artifact>>"
      artifact "cloudmarket-order-service:1.0 <<artifact>>"
    }
  }
}
node "External Payment Gateway <<device>>" as payment_ext
node "External Email/Push Provider <<device>>" as notify_ext
actor "Client / API Consumer" as client

client --> container : HTTPS / REST (TCP 3000)
container --> payment_ext : HTTPS / TLS (TCP 443)
container --> notify_ext : SMTP / HTTPS (TCP 443)
@enduml
```

* **Відповідність вузлів та конфігурації:** вузол `cloudmarket-order-service` на діаграмі повністю відповідає сервісу `cloudmarket-order-service` у файлі `docker-compose.yml` (образ збирається з `Dockerfile`, проброс порту `3000:3000`, мережа `cloudmarket-net`).

---

### 8. Компроміси та ризики
* **Trade-off 1 (In-Memory шина проти зовнішнього брокера):** вибір `InMemoryEventBus` спрощує розгортання та усуває мережеві затримки в межах одного контейнера, але при горизонтальному масштабуванні сервісу до кількох екземплярів вимагатиме міграції адаптера `IEventPublisher` на RabbitMQ або Kafka (без зміни коду `Application` та `Domain`).
* **Trade-off 2 (In-Memory сховища проти зовнішньої СУБД/Redis):** використання `InMemoryOrderRepository` та `ProcessedEventsStore` у пам'яті процесу забезпечує миттєві тести та демонстрацію, проте при перезапуску контейнера стан не зберігається на диск; у production-конфігурації підключаються PostgreSQL та Redis через реалізацію наявних портів.
