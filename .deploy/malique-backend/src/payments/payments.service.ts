import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PaymentsService {
  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
  ) {}

  /**
   * Verify a Paystack payment by transaction reference
   */
  async verifyPayment(reference: string) {
    const paystackSecret = this.configService.get<string>('PAYSTACK_SECRET_KEY');

    // Verify with Paystack API
    const response = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: {
          Authorization: `Bearer ${paystackSecret}`,
          'Content-Type': 'application/json',
        },
      },
    );

    const data = await response.json();

    if (!data.status) {
      throw new BadRequestException('Payment verification failed');
    }

    if (data.data.status !== 'success') {
      throw new BadRequestException('Payment was not successful');
    }

    // Find the payment record
    const payment = await this.prisma.payment.findFirst({
      where: { transactionRef: reference },
      include: { order: true },
    });

    if (!payment) {
      throw new BadRequestException('Payment record not found');
    }

    // Update payment status
    await this.prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: 'success',
        paidAt: new Date(),
        gateway: 'paystack',
        metadata: data.data as any,
      },
    });

    // Update order payment status
    await this.prisma.order.update({
      where: { id: payment.orderId },
      data: {
        paymentStatus: 'paid',
      },
    });

    return {
      message: 'Payment verified successfully',
      reference,
      amount: data.data.amount / 100, // Paystack returns amount in kobo
    };
  }

  /**
   * Handle Paystack webhook events
   */
  async handleWebhook(event: any) {
    const { event: eventType, data } = event;

    if (eventType === 'charge.success') {
      const reference = data.reference;

      const payment = await this.prisma.payment.findFirst({
        where: { transactionRef: reference },
      });

      if (payment && payment.status !== 'success') {
        await this.prisma.payment.update({
          where: { id: payment.id },
          data: {
            status: 'success',
            paidAt: new Date(),
            gateway: 'paystack',
            metadata: data as any,
          },
        });

        await this.prisma.order.update({
          where: { id: payment.orderId },
          data: { paymentStatus: 'paid' },
        });
      }
    }

    return { received: true };
  }

  /**
   * Create a payment record for an order
   */
  async createPaymentRecord(orderId: string, amount: number, method: string, reference?: string) {
    return this.prisma.payment.create({
      data: {
        orderId,
        amount,
        paymentMethod: method as any,
        transactionRef: reference,
        status: 'pending',
      },
    });
  }
}
