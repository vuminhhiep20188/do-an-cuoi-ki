import { Injectable } from '@nestjs/common';
import * as PDFDocument from 'pdfkit';
import * as ExcelJS from 'exceljs';

const VND = (n: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n);

const fmtDate = (d?: string | Date) =>
  d ? new Date(d).toLocaleDateString('vi-VN') : '—';

// ─── Helper: buffer a PDFKit document ────────────────────────────────────────
function bufferPdf(doc: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}

// ─── Shared PDF helpers ───────────────────────────────────────────────────────
function pdfHeader(doc: PDFKit.PDFDocument, title: string, subtitle?: string) {
  doc
    .fontSize(18).fillColor('#7c3aed').text('PERFUME SHOP', { align: 'center' })
    .moveDown(0.2)
    .fontSize(14).fillColor('#1f2937').text(title, { align: 'center' });
  if (subtitle) {
    doc.fontSize(10).fillColor('#6b7280').text(subtitle, { align: 'center' });
  }
  doc
    .moveDown(0.5)
    .moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#e5e7eb').stroke()
    .moveDown(0.5)
    .fillColor('#111827');
}

function pdfFooter(doc: PDFKit.PDFDocument) {
  const pages = (doc as any).bufferedPageRange?.()?.count ?? 1;
  for (let i = 0; i < pages; i++) {
    doc.switchToPage(i);
    doc
      .fontSize(8).fillColor('#9ca3af')
      .text(
        `Xuất lúc: ${new Date().toLocaleString('vi-VN')}  —  Trang ${i + 1}/${pages}`,
        50, doc.page.height - 40,
        { align: 'center', width: 495 },
      );
  }
}

// ─── ExcelJS helpers ──────────────────────────────────────────────────────────
function xlsxHeader(sheet: ExcelJS.Worksheet, title: string, cols: string[]) {
  sheet.addRow(['PERFUME SHOP']);
  sheet.addRow([title]);
  sheet.addRow([`Xuất lúc: ${new Date().toLocaleString('vi-VN')}`]);
  sheet.addRow([]);
  const headerRow = sheet.addRow(cols);
  headerRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF7C3AED' } };
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { horizontal: 'center' };
  });
}

function xlsxAutoFit(sheet: ExcelJS.Worksheet) {
  sheet.columns.forEach((col) => {
    let maxLen = 10;
    col.eachCell?.((cell) => {
      const len = cell.value?.toString().length ?? 0;
      if (len > maxLen) maxLen = len;
    });
    col.width = Math.min(maxLen + 4, 50);
  });
}

@Injectable()
export class ExportService {

  // ─── Revenue ──────────────────────────────────────────────────────────────

  async revenueToExcel(data: any, from?: string, to?: string): Promise<Buffer> {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Perfume Shop';
    wb.created = new Date();

    const sheet = wb.addWorksheet('Doanh thu');
    const title = `Báo cáo doanh thu${from ? ` (${fmtDate(from)} — ${fmtDate(to)})` : ''}`;
    xlsxHeader(sheet, title, ['Ngày', 'Số đơn', 'Doanh thu (VND)', 'TB / đơn (VND)']);

    (data.items || []).forEach((row: any) => {
      sheet.addRow([
        row._id,
        row.orders,
        row.revenue,
        Math.round(row.avgOrderValue),
      ]);
    });

    sheet.addRow([]);
    const sumRow = sheet.addRow(['TỔNG', data.totalOrders, data.totalRevenue, data.avgOrderValue]);
    sumRow.eachCell((cell) => { cell.font = { bold: true }; });

    // Format currency columns
    [3, 4].forEach((col) => {
      sheet.getColumn(col).numFmt = '#,##0';
    });

    xlsxAutoFit(sheet);
    return wb.xlsx.writeBuffer() as unknown as Promise<Buffer>;
  }

  async revenueToPdf(data: any, from?: string, to?: string): Promise<Buffer> {
    const doc = new PDFDocument({ margin: 50, bufferPages: true });
    const subtitle = from ? `Từ ${fmtDate(from)} đến ${fmtDate(to)}` : undefined;
    pdfHeader(doc, 'BÁO CÁO DOANH THU', subtitle);

    // Summary boxes
    doc.fontSize(10);
    const boxY = doc.y;
    doc.rect(50, boxY, 160, 50).fillColor('#f5f3ff').fill()
      .fillColor('#7c3aed').text('Tổng doanh thu', 55, boxY + 8, { width: 150, align: 'center' })
      .fontSize(12).text(VND(data.totalRevenue || 0), 55, boxY + 24, { width: 150, align: 'center' });

    doc.rect(230, boxY, 130, 50).fillColor('#f0fdf4').fill()
      .fillColor('#059669').fontSize(10).text('Số đơn hàng', 235, boxY + 8, { width: 120, align: 'center' })
      .fontSize(12).text(`${data.totalOrders || 0} đơn`, 235, boxY + 24, { width: 120, align: 'center' });

    doc.rect(380, boxY, 165, 50).fillColor('#eff6ff').fill()
      .fillColor('#2563eb').fontSize(10).text('TB / đơn', 385, boxY + 8, { width: 155, align: 'center' })
      .fontSize(12).text(VND(data.avgOrderValue || 0), 385, boxY + 24, { width: 155, align: 'center' });

    doc.y = boxY + 65;
    doc.fillColor('#111827');

    // Table
    const colWidths = [120, 70, 160, 130];
    const headers = ['Ngày', 'Số đơn', 'Doanh thu', 'TB / đơn'];
    const startX = 50;

    // Header row
    doc.rect(startX, doc.y, 495, 20).fillColor('#7c3aed').fill();
    headers.forEach((h, i) => {
      const x = startX + colWidths.slice(0, i).reduce((a, b) => a + b, 0);
      doc.fillColor('#ffffff').fontSize(9).text(h, x + 4, doc.y - 16, { width: colWidths[i] - 8 });
    });
    doc.y += 4;

    // Data rows
    (data.items || []).forEach((row: any, idx: number) => {
      const rowY = doc.y;
      if (idx % 2 === 0) {
        doc.rect(startX, rowY, 495, 18).fillColor('#fafafa').fill();
      }
      const cells = [row._id, row.orders, VND(row.revenue), VND(Math.round(row.avgOrderValue))];
      cells.forEach((cell, i) => {
        const x = startX + colWidths.slice(0, i).reduce((a, b) => a + b, 0);
        doc.fillColor('#374151').fontSize(9).text(String(cell), x + 4, rowY + 4, { width: colWidths[i] - 8 });
      });
      doc.y = rowY + 20;
      if (doc.y > 720) { doc.addPage(); }
    });

    pdfFooter(doc);
    return bufferPdf(doc);
  }

  // ─── Inventory ─────────────────────────────────────────────────────────────

  async inventoryToExcel(data: any): Promise<Buffer> {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Perfume Shop';

    const sheet = wb.addWorksheet('Tồn kho');
    xlsxHeader(sheet, 'Báo cáo tồn kho', [
      'STT', 'Tên sản phẩm', 'SKU', 'Thương hiệu',
      'Tổng tồn', 'Có sẵn', 'Đặt trước', 'Cảnh báo thấp',
      'Giá bán (VND)', 'Giá trị tồn (VND)', 'Trạng thái',
    ]);

    (data.products || []).forEach((p: any, i: number) => {
      const available = p.inventory?.availableStock ?? 0;
      const total = p.inventory?.totalStock ?? 0;
      const alert = p.inventory?.lowStockAlert ?? 10;
      const price = p.pricing?.retailPrice ?? 0;
      const row = sheet.addRow([
        i + 1, p.name, p.sku, p.brand,
        total, available, p.inventory?.reservedStock ?? 0, alert,
        price, total * price,
        available === 0 ? 'Hết hàng' : available <= alert ? 'Sắp hết' : 'Còn hàng',
      ]);

      // Color-code status
      const statusCell = row.getCell(11);
      if (available === 0) {
        statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
        statusCell.font = { color: { argb: 'FFDC2626' } };
      } else if (available <= alert) {
        statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF7ED' } };
        statusCell.font = { color: { argb: 'FFD97706' } };
      }
    });

    sheet.addRow([]);
    sheet.addRow(['', 'TỔNG SẢN PHẨM', data.totalProducts, '', '', '', '', '', '', data.totalStockValue, '']);

    [9, 10].forEach((col) => { sheet.getColumn(col).numFmt = '#,##0'; });
    xlsxAutoFit(sheet);

    // Summary sheet
    const sum = wb.addWorksheet('Tóm tắt');
    sum.addRow(['Chỉ số', 'Giá trị']);
    sum.addRow(['Tổng sản phẩm', data.totalProducts]);
    sum.addRow(['Tổng giá trị tồn kho (VND)', data.totalStockValue]);
    sum.addRow(['Sản phẩm sắp hết', data.lowStockCount]);
    sum.addRow(['Sản phẩm hết hàng', data.outOfStockCount]);
    sum.getColumn(2).numFmt = '#,##0';
    xlsxAutoFit(sum);

    return wb.xlsx.writeBuffer() as unknown as Promise<Buffer>;
  }

  async inventoryToPdf(data: any): Promise<Buffer> {
    const doc = new PDFDocument({ margin: 50, bufferPages: true });
    pdfHeader(doc, 'BÁO CÁO TỒN KHO', `Xuất ngày ${fmtDate(new Date())}`);

    // Summary
    doc.fontSize(10);
    const sumY = doc.y;
    const boxes = [
      { label: 'Tổng SP', value: data.totalProducts, color: '#7c3aed', bg: '#f5f3ff' },
      { label: 'Giá trị tồn', value: VND(data.totalStockValue || 0), color: '#2563eb', bg: '#eff6ff' },
      { label: 'Sắp hết', value: data.lowStockCount, color: '#d97706', bg: '#fffbeb' },
      { label: 'Hết hàng', value: data.outOfStockCount, color: '#dc2626', bg: '#fef2f2' },
    ];
    boxes.forEach((b, i) => {
      const x = 50 + i * 125;
      doc.rect(x, sumY, 115, 48).fillColor(b.bg).fill()
        .fillColor(b.color).fontSize(9).text(b.label, x + 4, sumY + 6, { width: 107, align: 'center' })
        .fontSize(11).text(String(b.value), x + 4, sumY + 22, { width: 107, align: 'center' });
    });
    doc.y = sumY + 60;
    doc.fillColor('#111827');

    // Table
    const colW = [150, 70, 90, 65, 65, 100];
    const heads = ['Tên sản phẩm', 'SKU', 'Thương hiệu', 'Tổng', 'Có sẵn', 'Giá bán'];
    const startX = 50;

    doc.rect(startX, doc.y, 540, 20).fillColor('#7c3aed').fill();
    heads.forEach((h, i) => {
      const x = startX + colW.slice(0, i).reduce((a, b) => a + b, 0);
      doc.fillColor('#fff').fontSize(8).text(h, x + 3, doc.y - 15, { width: colW[i] - 6 });
    });
    doc.y += 5;

    (data.products || []).forEach((p: any, idx: number) => {
      if (doc.y > 720) { doc.addPage(); }
      const rowY = doc.y;
      const available = p.inventory?.availableStock ?? 0;
      const alert = p.inventory?.lowStockAlert ?? 10;
      const bg = available === 0 ? '#fef2f2' : available <= alert ? '#fffbeb' : '#fafafa';
      if (idx % 2 === 0 || available <= alert) {
        doc.rect(startX, rowY, 540, 18).fillColor(bg).fill();
      }
      const cells = [
        p.name?.substring(0, 30) + (p.name?.length > 30 ? '…' : ''),
        p.sku, p.brand || '—', p.inventory?.totalStock ?? 0,
        available, VND(p.pricing?.retailPrice ?? 0),
      ];
      cells.forEach((cell, i) => {
        const x = startX + colW.slice(0, i).reduce((a, b) => a + b, 0);
        doc.fillColor('#374151').fontSize(8).text(String(cell), x + 3, rowY + 4, { width: colW[i] - 6 });
      });
      doc.y = rowY + 20;
    });

    pdfFooter(doc);
    return bufferPdf(doc);
  }

  // ─── Orders Summary ────────────────────────────────────────────────────────

  async ordersToExcel(data: any, from?: string, to?: string): Promise<Buffer> {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Perfume Shop';

    const s1 = wb.addWorksheet('Theo trạng thái');
    const title = `Báo cáo đơn hàng${from ? ` (${fmtDate(from)} — ${fmtDate(to)})` : ''}`;
    xlsxHeader(s1, title, ['Trạng thái', 'Số đơn', 'Doanh thu (VND)']);
    (data.byStatus || []).forEach((r: any) => {
      s1.addRow([r._id, r.count, r.revenue]);
    });
    s1.getColumn(3).numFmt = '#,##0';
    xlsxAutoFit(s1);

    const s2 = wb.addWorksheet('Theo kênh bán');
    xlsxHeader(s2, 'Doanh thu theo kênh', ['Kênh', 'Số đơn', 'Doanh thu (VND)', 'TB / đơn (VND)']);
    (data.byChannel || []).forEach((r: any) => {
      s2.addRow([r._id, r.count, r.revenue, Math.round(r.avgOrder || 0)]);
    });
    [3, 4].forEach((c) => { s2.getColumn(c).numFmt = '#,##0'; });
    xlsxAutoFit(s2);

    return wb.xlsx.writeBuffer() as unknown as Promise<Buffer>;
  }

  async ordersToPdf(data: any, from?: string, to?: string): Promise<Buffer> {
    const doc = new PDFDocument({ margin: 50, bufferPages: true });
    const subtitle = from ? `Từ ${fmtDate(from)} đến ${fmtDate(to)}` : undefined;
    pdfHeader(doc, 'BÁO CÁO ĐƠN HÀNG', subtitle);

    // By status
    doc.fontSize(11).fillColor('#374151').text('Theo trạng thái', { underline: true }).moveDown(0.3);
    const statusLabels: Record<string, string> = {
      pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', packing: 'Đóng gói',
      shipping: 'Đang giao', completed: 'Hoàn thành', cancelled: 'Đã hủy',
    };
    const colW1 = [200, 100, 160];
    const startX = 50;

    doc.rect(startX, doc.y, 460, 20).fillColor('#7c3aed').fill();
    ['Trạng thái', 'Số đơn', 'Doanh thu'].forEach((h, i) => {
      const x = startX + colW1.slice(0, i).reduce((a, b) => a + b, 0);
      doc.fillColor('#fff').fontSize(9).text(h, x + 4, doc.y - 15, { width: colW1[i] - 8 });
    });
    doc.y += 5;

    (data.byStatus || []).forEach((r: any, idx: number) => {
      const rowY = doc.y;
      if (idx % 2 === 0) doc.rect(startX, rowY, 460, 18).fillColor('#fafafa').fill();
      const cells = [statusLabels[r._id] || r._id, r.count, VND(r.revenue)];
      cells.forEach((cell, i) => {
        const x = startX + colW1.slice(0, i).reduce((a, b) => a + b, 0);
        doc.fillColor('#374151').fontSize(9).text(String(cell), x + 4, rowY + 4, { width: colW1[i] - 8 });
      });
      doc.y = rowY + 20;
    });

    doc.moveDown(1);

    // By channel
    doc.fontSize(11).fillColor('#374151').text('Theo kênh bán', { underline: true }).moveDown(0.3);
    const channelLabels: Record<string, string> = {
      website: 'Website', pos: 'POS (Tại quầy)', wholesale: 'Bán sỉ',
      shopee: 'Shopee', lazada: 'Lazada', tiktok: 'TikTok Shop',
    };
    const colW2 = [160, 80, 140, 120];

    doc.rect(startX, doc.y, 500, 20).fillColor('#7c3aed').fill();
    ['Kênh', 'Số đơn', 'Doanh thu', 'TB / đơn'].forEach((h, i) => {
      const x = startX + colW2.slice(0, i).reduce((a, b) => a + b, 0);
      doc.fillColor('#fff').fontSize(9).text(h, x + 4, doc.y - 15, { width: colW2[i] - 8 });
    });
    doc.y += 5;

    (data.byChannel || []).forEach((r: any, idx: number) => {
      const rowY = doc.y;
      if (idx % 2 === 0) doc.rect(startX, rowY, 500, 18).fillColor('#fafafa').fill();
      const cells = [channelLabels[r._id] || r._id, r.count, VND(r.revenue), VND(Math.round(r.avgOrder || 0))];
      cells.forEach((cell, i) => {
        const x = startX + colW2.slice(0, i).reduce((a, b) => a + b, 0);
        doc.fillColor('#374151').fontSize(9).text(String(cell), x + 4, rowY + 4, { width: colW2[i] - 8 });
      });
      doc.y = rowY + 20;
    });

    pdfFooter(doc);
    return bufferPdf(doc);
  }
}
