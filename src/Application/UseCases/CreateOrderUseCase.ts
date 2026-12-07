import { randomUUID } from "crypto";
import { IOrderRepository } from "../../Domain/Repositories/IOrderRepository";
import { IPaymentGatewayPort } from "../Ports/IPaymentGatewayPort";
import { IEventPublisher } from "../Ports/IEventPublisher";
import { CreateOrderCommand } from "../DTOs/CreateOrderCommand";
import { OrderResultDTO } from "../DTOs/OrderResultDTO";
import { Order } from "../../Domain/Entities/Order";
import { OrderDomainException } from "../../Domain/Exceptions/OrderDomainException";
import { OrderCreatedEvent } from "../../Events/OrderCreatedEvent";

export class CreateOrderUseCase {
  constructor(
    private readonly orderRepository: IOrderRepository,
    private readonly paymentGateway: IPaymentGatewayPort,
    private readonly eventPublisher: IEventPublisher
  ) {}

  public async execute(command: CreateOrderCommand): Promise<OrderResultDTO> {
    const order = new Order(command.orderId, command.customerId, command.deliveryAddress, command.items);
    const total = order.calculateTotal();
    const paymentSuccess = await this.paymentGateway.charge(total.amount, total.currency, order.id);
    if (!paymentSuccess) throw new OrderDomainException("Платіж було відхилено еквайринговим шлюзом.");
    order.markAsPaid();
    await this.orderRepository.save(order);
    await this.eventPublisher.publish(new OrderCreatedEvent(
      randomUUID(), new Date().toISOString(), order.id, order.customerId, total.amount, total.currency, order.items
    ));
    return { orderId: order.id, status: order.status, totalAmount: total.amount, currency: total.currency };
  }
}