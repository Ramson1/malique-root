import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateDeliveryStatusDto } from './dto/update-delivery-status.dto';
import { AssignRiderDto } from './dto/assign-rider.dto';
import { PaginationDto } from '../common/dto/pagination.dto';

@Injectable()
export class DeliveriesService {
  constructor(private prisma: PrismaService) {}

  async findAll(pagination: PaginationDto, branchId?: string, riderId?: string, status?: string) {
    const where: any = {};
    if (branchId) where.pickupBranchId = branchId;
    if (riderId) where.riderId = riderId;
    if (status) where.status = status;

    const [deliveries, total] = await Promise.all([
      this.prisma.delivery.findMany({
        where,
        skip: pagination.skip,
        take: pagination.take,
        orderBy: { createdAt: 'desc' },
        include: {
          order: {
            include: {
              items: { include: { product: true } },
              customer: { select: { id: true, fullName: true, phone: true, address: true } },
            },
          },
          pickupBranch: { select: { id: true, name: true, address: true } },
        },
      }),
      this.prisma.delivery.count({ where }),
    ]);

    return {
      data: deliveries,
      total,
      page: pagination.page,
      limit: pagination.limit,
    };
  }

  async findOne(id: string) {
    const delivery = await this.prisma.delivery.findUnique({
      where: { id },
      include: {
        order: {
          include: {
            items: { include: { product: true } },
            customer: { select: { id: true, fullName: true, phone: true, address: true } },
          },
        },
        pickupBranch: true,
      },
    });

    if (!delivery) {
      throw new NotFoundException('Delivery not found');
    }

    return delivery;
  }

  async assignRider(id: string, dto: AssignRiderDto) {
    const delivery = await this.prisma.delivery.findUnique({
      where: { id },
    });

    if (!delivery) {
      throw new NotFoundException('Delivery not found');
    }

    // Verify the rider exists and is active
    const rider = await this.prisma.user.findFirst({
      where: { id: dto.riderId, role: 'rider', status: 'active' },
    });

    if (!rider) {
      throw new BadRequestException('Rider not found or not active');
    }

    return this.prisma.delivery.update({
      where: { id },
      data: { riderId: dto.riderId, status: 'assigned' },
      include: {
        order: {
          include: {
            items: { include: { product: true } },
            customer: { select: { id: true, fullName: true, phone: true, address: true } },
          },
        },
        pickupBranch: { select: { id: true, name: true, address: true } },
      },
    });
  }

  async updateStatus(id: string, dto: UpdateDeliveryStatusDto, userId: string) {
    const delivery = await this.prisma.delivery.findUnique({
      where: { id },
    });

    if (!delivery) {
      throw new NotFoundException('Delivery not found');
    }

    if (delivery.riderId !== userId) {
      throw new ForbiddenException('You can only update your own deliveries');
    }

    const updateData: any = { status: dto.status as any };

    if (dto.riderNote) updateData.riderNote = dto.riderNote;
    if (dto.failureReason) updateData.failureReason = dto.failureReason;

    if (dto.status === 'picked_up') {
      updateData.pickupTime = new Date();
    }

    if (dto.status === 'delivered') {
      updateData.deliveredAt = new Date();
      // Calculate actual delivery time
      if (delivery.pickupTime) {
        const diff = Date.now() - delivery.pickupTime.getTime();
        updateData.actualTime = Math.round(diff / 60000); // minutes
      }
    }

    const updated = await this.prisma.delivery.update({
      where: { id },
      data: updateData,
      include: {
        order: {
          include: {
            items: { include: { product: true } },
            customer: { select: { id: true, fullName: true, phone: true } },
          },
        },
      },
    });

    // Keep the linked order's lifecycle in sync so the admin Orders page and
    // analytics always reflect what the rider just did (never downgrade a
    // cancelled or already-delivered order).
    const orderSync: Record<string, string> = {
      picked_up: 'out_for_delivery',
      in_transit: 'out_for_delivery',
      delivered: 'delivered',
    };
    const nextOrderStatus = orderSync[dto.status as string];
    if (nextOrderStatus && updated.order && updated.order.status !== 'cancelled' && updated.order.status !== 'delivered') {
      await this.prisma.order
        .update({ where: { id: updated.orderId }, data: { status: nextOrderStatus as any } })
        .catch(() => undefined);
    }

    return updated;
  }
}
