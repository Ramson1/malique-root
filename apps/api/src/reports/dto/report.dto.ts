import { IsIn, IsOptional, IsString, Matches } from 'class-validator';

export const REPORT_FORMATS = ['pdf', 'xlsx', 'docx', 'csv'] as const;
export type ReportFormat = (typeof REPORT_FORMATS)[number];

// Shared filter set for every report. Dates are inclusive, "YYYY-MM-DD".
export class ReportQueryDto {
  @IsIn(REPORT_FORMATS, { message: 'format must be pdf | xlsx | docx | csv' })
  format!: ReportFormat;

  @IsOptional()
  @IsString()
  branchId?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'from must be YYYY-MM-DD' })
  from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'to must be YYYY-MM-DD' })
  to?: string;

  // Payroll only: the payslip period (YYYY-MM-DD, day ignored).
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'period must be YYYY-MM-DD' })
  period?: string;
}

// A neutral, format-agnostic table produced by the data builders.
export interface ReportDataset {
  title: string;
  subtitle: string;
  meta: { label: string; value: string }[];
  headers: string[];
  rows: (string | number)[][];
  // Column indexes that hold currency and should be right-aligned.
  numericCols: number[];
}

export function toRange(from?: string, to?: string): { gte?: Date; lte?: Date } {
  const range: { gte?: Date; lte?: Date } = {};
  if (from) range.gte = new Date(`${from}T00:00:00.000Z`);
  if (to) range.lte = new Date(`${to}T23:59:59.999Z`);
  return range;
}
