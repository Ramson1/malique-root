import type { Response } from 'express';
import * as ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { ReportDataset } from './dto/report.dto';

// File-naming + Content-Disposition are centralised so every report downloads
// with a readable, timestamped name.
export function safeName(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function disposition(title: string, ext: string): string {
  const stamp = new Date().toISOString().slice(0, 10);
  return `attachment; filename="${safeName(title)}-${stamp}.${ext}"`;
}

function cellText(v: string | number): string {
  if (typeof v === 'number') return v.toLocaleString('en-NG');
  return v ?? '';
}

export function renderCsv(res: Response, data: ReportDataset) {
  const esc = (v: string | number) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines: string[] = [];
  lines.push(esc(data.title));
  lines.push(esc(data.subtitle));
  for (const m of data.meta) lines.push(`${esc(m.label)},${esc(m.value)}`);
  lines.push('');
  lines.push(data.headers.map(esc).join(','));
  for (const row of data.rows) lines.push(row.map(esc).join(','));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', disposition(data.title, 'csv'));
  res.send(lines.join('\r\n'));
}

export async function renderXlsx(res: Response, data: ReportDataset) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Malique Admin';
  const sheet = wb.addWorksheet(data.title.slice(0, 30) || 'Report');

  sheet.getCell('A1').value = data.title;
  sheet.getCell('A1').font = { bold: true, size: 14 };
  sheet.getCell('A2').value = data.subtitle;
  sheet.getCell('A2').font = { italic: true, color: { argb: 'FF64748B' } };

  let r = 3;
  for (const m of data.meta) {
    sheet.getCell(`A${r}`).value = m.label;
    sheet.getCell(`A${r}`).font = { bold: true };
    sheet.getCell(`B${r}`).value = m.value;
    r++;
  }
  r++;

  const headerRow = sheet.getRow(r);
  data.headers.forEach((h, i) => {
    const c = headerRow.getCell(i + 1);
    c.value = h;
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
    c.alignment = { vertical: 'middle' };
  });
  r++;

  for (const row of data.rows) {
    const excelRow = sheet.getRow(r);
    row.forEach((v, i) => {
      const c = excelRow.getCell(i + 1);
      c.value = v;
      if (data.numericCols.includes(i)) c.alignment = { horizontal: 'right' };
    });
    r++;
  }

  // Reasonable column widths based on the longest value per column.
  data.headers.forEach((h, i) => {
    let max = h.length;
    for (const row of data.rows) max = Math.max(max, String(row[i] ?? '').length);
    sheet.getColumn(i + 1).width = Math.min(40, Math.max(12, max + 2));
  });

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  res.setHeader('Content-Disposition', disposition(data.title, 'xlsx'));
  await wb.xlsx.write(res);
  res.end();
}

export async function renderDocx(res: Response, data: ReportDataset) {
  const headCell = (h: string) =>
    new TableCell({
      width: { size: 100 / data.headers.length, type: WidthType.PERCENTAGE },
      shading: { fill: '1E3A5F' },
      children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, color: 'FFFFFF' })] })],
    });
  const bodyCell = (v: string | number, numeric: boolean) =>
    new TableCell({
      children: [
        new Paragraph({
          alignment: numeric ? AlignmentType.RIGHT : AlignmentType.LEFT,
          children: [new TextRun(cellText(v))],
        }),
      ],
    });

  const table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: data.headers.map(headCell) }),
      ...data.rows.map(
        (row) =>
          new TableRow({
            children: row.map((v, i) => bodyCell(v, data.numericCols.includes(i))),
          }),
      ),
    ],
  });

  const children: (Paragraph | Table)[] = [
    new Paragraph({ text: data.title, heading: HeadingLevel.HEADING_1 }),
    new Paragraph({ children: [new TextRun({ text: data.subtitle, italics: true })] }),
    new Paragraph({ text: '' }),
  ];
  for (const m of data.meta) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: `${m.label}: `, bold: true }), new TextRun(m.value)],
      }),
    );
  }
  children.push(new Paragraph({ text: '' }));
  children.push(table);

  const doc = new Document({ sections: [{ children }] });
  const buffer = await Packer.toBuffer(doc);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  res.setHeader('Content-Disposition', disposition(data.title, 'docx'));
  res.end(buffer);
}

export function renderPdf(res: Response, data: ReportDataset) {
  const doc = new PDFDocument({ size: 'A4', layout: data.headers.length > 6 ? 'landscape' : 'portrait', margin: 40 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', disposition(data.title, 'pdf'));
  doc.pipe(res);

  const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const left = doc.page.margins.left;

  doc.fontSize(16).fillColor('#0f2942').text(data.title);
  doc.fontSize(9).fillColor('#64748b').text(data.subtitle);
  doc.moveDown(0.5);

  doc.fontSize(9).fillColor('#334155');
  for (const m of data.meta) {
    doc.text(`${m.label}: ${m.value}`);
  }
  doc.moveDown(0.8);

  const cols = data.headers.length;
  const widths = data.headers.map((_, i) =>
    data.numericCols.includes(i) ? pageWidth * 0.13 : (pageWidth - pageWidth * 0.13 * data.numericCols.length) / (cols - data.numericCols.length),
  );

  let y = doc.y;
  const rowH = 18;

  const drawHeader = () => {
    doc.rect(left, y, pageWidth, rowH).fill('#1e3a5f');
    doc.fillColor('#ffffff').fontSize(8);
    let x = left + 4;
    data.headers.forEach((h, i) => {
      doc.text(h, x, y + 5, { width: widths[i] - 6, ellipsis: true });
      x += widths[i];
    });
    y += rowH;
    doc.fillColor('#334155').fontSize(8);
  };

  drawHeader();

  data.rows.forEach((row, ri) => {
    if (y + rowH > doc.page.height - doc.page.margins.bottom - 20) {
      doc.addPage();
      y = doc.page.margins.top;
      drawHeader();
    }
    if (ri % 2 === 0) doc.rect(left, y, pageWidth, rowH).fill('#f8fafc');
    doc.fillColor('#334155').fontSize(8);
    let x = left + 4;
    row.forEach((v, i) => {
      const numeric = data.numericCols.includes(i);
      const text = cellText(v);
      if (numeric) {
        doc.text(text, x, y + 5, { width: widths[i] - 8, align: 'right' });
      } else {
        doc.text(text, x, y + 5, { width: widths[i] - 6, ellipsis: true });
      }
      x += widths[i];
    });
    y += rowH;
  });

  doc
    .fontSize(7)
    .fillColor('#94a3b8')
    .text(
      `Generated ${new Date().toLocaleString('en-NG')} · Designed & developed by Black-Box Tech`,
      left,
      doc.page.height - doc.page.margins.bottom + 10,
      { width: pageWidth, align: 'center' },
    );

  doc.end();
}
