import { Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { GasService } from '../gas/gas.service';
import { PayrollService } from '../payroll/payroll.service';
import { ReportQueryDto, toRange, type ReportDataset } from './dto/report.dto';
import { renderCsv, renderDocx, renderPdf, renderXlsx } from './reports.renderers';

function money(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}
function day(d: Date | null | undefined): string {
  return d ? new Date(d).toLocaleDateString('en-NG') : '—';
}
function rangeLabel(q: ReportQueryDto): string {
  if (q.from && q.to) return `${day(new Date(q.from))} – ${day(new Date(q.to))}`;
  if (q.from) return `from ${day(new Date(q.from))}`;
  if (q.to) return `up to ${day(new Date(q.to))}`;
  return 'All time';
}

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gas: GasService,
    private readonly payroll: PayrollService,
  ) {}

  // ─── Data builders ─────────────────────────────────────
  private async salesData(q: ReportQueryDto): Promise<ReportDataset> {
    const where: any = {};
    const range = toRange(q.from, q.to);
    if (Object.keys(range).length) where.createdAt = range;
    if (q.branchId) where.branchId = q.branchId;

    const [orders, agg] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: {
          customer: { select: { fullName: true } },
          branch: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 2000,
      }),
      this.prisma.order.aggregate({ where, _sum: { totalAmount: true }, _count: true }),
    ]);

    return {
      title: 'Sales Report',
      subtitle: `Orders · ${rangeLabel(q)}`,
      meta: [
        { label: 'Orders', value: String(agg._count) },
        { label: 'Gross sales (₦)', value: money(Number(agg._sum.totalAmount ?? 0)).toLocaleString('en-NG') },
      ],
      headers: ['Order #', 'Date', 'Customer', 'Branch', 'Status', 'Payment', 'Method', 'Total (₦)'],
      rows: orders.map((o: any) => [
        o.orderNumber,
        day(o.createdAt),
        o.customer?.fullName ?? '—',
        o.branch?.name ?? '—',
        o.status,
        o.paymentStatus,
        o.paymentMethod ?? '—',
        money(Number(o.totalAmount)),
      ]),
      numericCols: [7],
    };
  }

  private async gasData(q: ReportQueryDto): Promise<ReportDataset> {
    const b = await this.gas.balance({ branchId: q.branchId, from: q.from, to: q.to } as any);
    const branchName = q.branchId
      ? (await this.prisma.branch.findUnique({ where: { id: q.branchId } }))?.name ?? 'Branch'
      : 'All branches';

    return {
      title: 'Gas Balance Report',
      subtitle: `LPG mass balance · ${branchName} · ${rangeLabel(q)}`,
      meta: [
        { label: 'Balance status', value: b.status.toUpperCase() },
        { label: 'Variance (%)', value: String(b.variancePct) },
      ],
      headers: ['Metric', 'Value (kg)'],
      rows: [
        ['Opening stock', b.openingKg],
        ['Purchases (in)', b.purchasesKg],
        ['Dispensed / filled (out)', b.dispensedKg],
        ['Expected closing', b.expectedClosingKg],
        ['Actual closing (tank reading)', b.hasActual ? b.actualClosingKg : 'No reading'],
        ['Variance (shrinkage if negative)', b.varianceKg],
        ['Current on hand', b.currentOnHandKg],
      ],
      numericCols: [1],
    };
  }

  private async attendanceData(q: ReportQueryDto): Promise<ReportDataset> {
    const where: any = {};
    const range = toRange(q.from, q.to);
    if (Object.keys(range).length) where.clockIn = range;
    if (q.branchId) where.branchId = q.branchId;

    const rows = await this.prisma.attendance.findMany({
      where,
      include: {
        user: { select: { fullName: true } },
        branch: { select: { name: true } },
      },
      orderBy: { clockIn: 'desc' },
      take: 3000,
    });

    return {
      title: 'Attendance Report',
      subtitle: `Check-in log · ${rangeLabel(q)}`,
      meta: [{ label: 'Records', value: String(rows.length) }],
      headers: ['Staff', 'Branch', 'Date', 'Clock In', 'Clock Out', 'Hours', 'Verified', 'Status'],
      rows: rows.map((a: any) => [
        a.user?.fullName ?? '—',
        a.branch?.name ?? '—',
        day(a.clockIn),
        new Date(a.clockIn).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' }),
        a.clockOut
          ? new Date(a.clockOut).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })
          : '—',
        Number(a.totalHours ?? 0),
        a.verificationMethod ?? 'manual',
        a.status,
      ]),
      numericCols: [5],
    };
  }

  private async payrollData(q: ReportQueryDto): Promise<ReportDataset> {
    const period = q.period ?? q.from;
    const { payslips, totals } = await this.payroll.listPayroll({
      branchId: q.branchId,
      period,
    } as any);

    return {
      title: 'Payroll Report',
      subtitle: `Payslips · ${period ?? 'current period'}`,
      meta: [
        { label: 'Payslips', value: String(totals.count) },
        { label: 'Gross (₦)', value: money(totals.gross).toLocaleString('en-NG') },
        { label: 'Net payable (₦)', value: money(totals.net).toLocaleString('en-NG') },
      ],
      headers: ['Staff', 'Branch', 'Period', 'Basic', 'Allowances', 'Overtime', 'Bonus', 'Deductions', 'Net (₦)', 'Status'],
      rows: payslips.map((p: any) => [
        p.staffName,
        p.branchName,
        p.period,
        money(p.basicSalary),
        money(p.allowances),
        money(p.overtimePay),
        money(p.bonus),
        money(p.deductions),
        money(p.net),
        p.status,
      ]),
      numericCols: [3, 4, 5, 6, 7, 8],
    };
  }

  // ─── Dispatcher ────────────────────────────────────────
  private async build(kind: string, q: ReportQueryDto): Promise<ReportDataset> {
    switch (kind) {
      case 'sales':
        return this.salesData(q);
      case 'gas-balance':
        return this.gasData(q);
      case 'attendance':
        return this.attendanceData(q);
      case 'payroll':
        return this.payrollData(q);
      default:
        return this.salesData(q);
    }
  }

  // JSON dataset (used by the Reports page live preview).
  async preview(kind: string, q: ReportQueryDto): Promise<ReportDataset> {
    return this.build(kind, q);
  }

  async export(kind: string, q: ReportQueryDto, res: Response) {
    const data = await this.build(kind, q);
    switch (q.format) {
      case 'csv':
        return renderCsv(res, data);
      case 'xlsx':
        return renderXlsx(res, data);
      case 'docx':
        return renderDocx(res, data);
      case 'pdf':
        return renderPdf(res, data);
      default:
        return renderCsv(res, data);
    }
  }
}
