import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { PaginationDto } from '../common/dto/pagination.dto';
import { MailService } from '../mail/mail.service';
import { generateOrderNumber } from './order-number.util';

@Injectable()
export class OrdersService {
  constructor(
    private prisma: PrismaService,
    private mailService: MailService,
  ) {}

  async create(dto: CreateOrderDto, customerId: string) {
    const orderNumber = await generateOrderNumber(this.prisma);

    // Calculate totals from items
    let subtotal = 0;
    const orderItems = dto.items.map((item) => {
      const totalPrice = item.unitPrice * item.quantity;
      subtotal += totalPrice;
      return {
        productId: item.productId,
        sizeKg: item.sizeKg,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice,
        isRefill: item.isRefill || false,
        cylinderSerial: item.cylinderSerial,
      };
    });

    const deliveryFee = dto.deliveryFee || 0;
    const discount = dto.discount || 0;
    const totalAmount = subtotal + deliveryFee - discount;

    const order = await this.prisma.order.create({
      data: {
        orderNumber,
        customerId,
        branchId: dto.branchId,
        orderType: (dto.orderType as any) || 'online',
        subtotal,
        deliveryFee,
        discount,
        totalAmount,
        paymentMethod: (dto.paymentMethod as any) || null,
        notes: dto.notes,
        items: {
          create: orderItems,
        },
      },
      include: {
        items: { include: { product: true } },
        customer: true,
        branch: true,
      },
    });

    // Create delivery if delivery address is provided
    if (dto.deliveryAddress) {
      // Find an available rider for the branch
      const rider = await this.prisma.user.findFirst({
        where: { branchId: dto.branchId, role: 'rider', status: 'active' },
      });

      if (rider) {
        await this.prisma.delivery.create({
          data: {
            orderId: order.id,
            riderId: rider.id,
            pickupBranchId: dto.branchId,
            deliveryAddress: dto.deliveryAddress,
            deliveryLat: dto.deliveryLat,
            deliveryLng: dto.deliveryLng,
            deliveryFee,
          },
        });
      }
    }

    // Update customer stats
    await this.prisma.customer.update({
      where: { id: customerId },
      data: {
        orderCount: { increment: 1 },
        totalSpent: { increment: totalAmount },
      },
    });

    // Send order confirmation email
    try {
      await this.mailService.sendOrderConfirmation(
        order.customer.email,
        order.customer.fullName,
        order.orderNumber,
        totalAmount,
      );
    } catch (error) {
      // Don't fail the order if email fails
      console.error('Failed to send order confirmation email:', error);
    }

    return order;
  }

  async findAll(pagination: PaginationDto, customerId?: string, branchId?: string, status?: string) {
    const where: any = {};
    if (customerId) where.customerId = customerId;
    if (branchId) where.branchId = branchId;
    if (status) where.status = status;

    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip: pagination.skip,
        take: pagination.take,
        orderBy: { createdAt: 'desc' },
        include: {
          items: { include: { product: true } },
          customer: { select: { id: true, fullName: true, email: true, phone: true } },
          branch: { select: { id: true, name: true } },
          delivery: true,
          payments: true,
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      data: orders,
      total,
      page: pagination.page,
      limit: pagination.limit,
    };
  }

  async findOne(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        items: { include: { product: true } },
        customer: { select: { id: true, fullName: true, email: true, phone: true, address: true } },
        branch: true,
        delivery: { include: { pickupBranch: true } },
        payments: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }

  async updateStatus(id: string, dto: UpdateOrderStatusDto) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: { customer: true },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    const updateData: any = { status: dto.status as any };

    if (dto.status === 'cancelled') {
      updateData.cancelledAt = new Date();
      updateData.cancelReason = dto.cancelReason;
    }

    if (dto.status === 'delivered') {
      updateData.deliveredAt = new Date();
    }

    return this.prisma.order.update({
      where: { id },
      data: updateData,
      include: {
        items: { include: { product: true } },
        customer: { select: { id: true, fullName: true, email: true } },
      },
    });
  }
}
