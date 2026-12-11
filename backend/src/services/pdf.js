import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import { formatDateTimeCompact, formatMoney, formatQty } from '../format.js';

const assets = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../assets');
const logoPath = path.join(assets, 'logo-green.png');

const GREEN = '#1E3527';
const GOLD = '#B8924C';
const CREAM = '#EDDAB2';
const INK = '#2D190F';
const MUTED = '#6A6A44';
const LINE = '#E5D8C4';
const ZEBRA = '#F7F3EA';
const LABEL = '#F3EEE4';
const PAPER = '#FFFCF8';
const MARGIN = 36;
const DATE_KEYS = new Set(['fecha', 'limite', 'recibido']);
const MEASURE_KEYS = new Set(['rendimiento', 'humedad', 'calidad', 'catacion', 'horas']);
const FLEX_KEYS = new Set(['notas', 'descripcion', 'nombre', 'detalle', 'productor', 'cliente', 'variedad', 'envio']);

function isMeasure(column) {
  return Boolean(column?.money || column?.qty || column?.numeric || MEASURE_KEYS.has(column?.key));
}

function asNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function displayValue(column, row) {
  const value = row?.[column.key];
  if (value == null || value === '') return '—';
  const number = asNumber(value);
  if (column.money && number != null) return formatMoney(number);
  if (column.qty && number != null) return formatQty(number, 3);
  if ((column.numeric || MEASURE_KEYS.has(column.key)) && number != null) return formatQty(number, 2);
  return String(value);
}

function wraps(column, value) {
  if (isMeasure(column) || DATE_KEYS.has(column.key)) return false;
  return String(value).length > 32;
}

function limits(column) {
  if (DATE_KEYS.has(column.key)) return { min: 96, max: 118 };
  if (isMeasure(column)) return { min: 62, max: 96 };
  if (FLEX_KEYS.has(column.key)) return { min: 78, max: 210 };
  return { min: 54, max: 140 };
}

function measureColumns(probe, columns, rows) {
  return columns.map((column) => {
    probe.font('Helvetica-Bold').fontSize(8);
    let width = probe.widthOfString(column.header);
    probe.font('Helvetica').fontSize(9);
    for (const row of rows.slice(0, 80)) {
      width = Math.max(width, probe.widthOfString(displayValue(column, row)));
    }
    const { min, max } = limits(column);
    return Math.min(Math.max(width + 16, min), max);
  });
}

function snap(widths, usable) {
  const sum = widths.reduce((total, width) => total + width, 0) || 1;
  const scaled = widths.map((width) => Math.round((width / sum) * usable * 100) / 100);
  scaled[scaled.length - 1] = Math.round((usable - scaled.slice(0, -1).reduce((total, width) => total + width, 0)) * 100) / 100;
  return scaled;
}

function fitWidths(preferred, columns, usable) {
  const sum = preferred.reduce((total, width) => total + width, 0);
  if (sum <= usable) {
    const extra = usable - sum;
    const flex = columns.map((column, index) => (FLEX_KEYS.has(column.key) ? preferred[index] : 0));
    const flexSum = flex.reduce((total, width) => total + width, 0);
    const widths = preferred.slice();
    if (flexSum > 0) {
      const flexExtra = extra * 0.65;
      const rest = extra - flexExtra;
      for (let index = 0; index < widths.length; index += 1) {
        widths[index] += rest / widths.length;
        if (flex[index]) widths[index] += flexExtra * (flex[index] / flexSum);
      }
      return snap(widths, usable);
    }
  }
  return snap(preferred, usable);
}

function pickLayout(preferred) {
  const portrait = 612 - MARGIN * 2;
  const sum = preferred.reduce((total, width) => total + width, 0);
  return sum <= portrait * 1.06 ? 'portrait' : 'landscape';
}

function paintBackground(doc) {
  doc.save();
  doc.rect(0, 0, doc.page.width, doc.page.height).fill(PAPER);
  doc.restore();
}

function paintHeader(doc, title, subtitle) {
  const width = doc.page.width;
  doc.save();
  doc.rect(0, 0, width, 76).fill(GREEN);
  doc.rect(0, 76, width, 3).fill(GOLD);
  try {
    doc.image(logoPath, MARGIN, 12, { height: 52 });
  } catch {
    doc.fillColor(CREAM).font('Helvetica-Bold').fontSize(13).text('CREATIVA', MARGIN, 30, { lineBreak: false });
  }
  const titleWidth = Math.min(380, width - MARGIN - 200);
  const titleX = width - MARGIN - titleWidth;
  doc.fillColor(CREAM).font('Helvetica-Bold').fontSize(16).text(title, titleX, 22, {
    width: titleWidth,
    align: 'right',
    lineBreak: false,
    ellipsis: true,
  });
  doc.font('Helvetica').fontSize(9).fillColor('#D9C7A6').text(subtitle || 'Creativa Coffee Roasters', titleX, 44, {
    width: titleWidth,
    align: 'right',
    lineBreak: false,
    ellipsis: true,
  });
  doc.restore();
}

function contentBottom(doc) {
  return doc.page.height - 46;
}

function drawFooter(doc, page, total) {
  const y = doc.page.height - 28;
  doc.save();
  doc.moveTo(MARGIN, doc.page.height - 38).lineTo(doc.page.width - MARGIN, doc.page.height - 38).strokeColor(GOLD).lineWidth(0.7).stroke();
  doc.font('Helvetica').fontSize(8).fillColor(MUTED).text(
    `Creativa Coffee Roasters   ·   Beneficio de café   ·   Página ${page} de ${total}`,
    MARGIN,
    y,
    { width: doc.page.width - MARGIN * 2, align: 'center', lineBreak: false },
  );
  doc.restore();
}

function drawInfo(doc, y, width, label) {
  doc.font('Helvetica').fontSize(8).fillColor(MUTED);
  doc.text(label, MARGIN, y, { width: width * 0.4, lineBreak: false });
  doc.text(`Generado el ${formatDateTimeCompact(new Date())}`, MARGIN, y, {
    width,
    align: 'right',
    lineBreak: false,
  });
  return y + 18;
}

function drawNote(doc, y, width, note) {
  doc.font('Helvetica').fontSize(9);
  const textHeight = doc.heightOfString(note, { width: width - 28 });
  const boxHeight = textHeight + 16;
  doc.save();
  doc.roundedRect(MARGIN, y, width, boxHeight, 3).fill('#F6F1E6');
  doc.rect(MARGIN, y, 3, boxHeight).fill(GOLD);
  doc.fillColor(INK).font('Helvetica').fontSize(9).text(note, MARGIN + 14, y + 8, { width: width - 28 });
  doc.restore();
  return y + boxHeight + 14;
}

function drawMeta(doc, meta, startY, newPage) {
  const width = doc.page.width - MARGIN * 2;
  const labelWidth = 176;
  let y = startY;
  meta.forEach(([label, raw]) => {
    const value = raw == null || raw === '' ? '—' : String(raw);
    doc.font('Helvetica').fontSize(10);
    const valueHeight = doc.heightOfString(value, { width: width - labelWidth - 16 });
    const rowHeight = Math.max(24, valueHeight + 12);
    if (y + rowHeight > contentBottom(doc)) {
      newPage();
      y = 96;
    }
    doc.save();
    doc.rect(MARGIN, y, labelWidth, rowHeight).fill(LABEL);
    doc.rect(MARGIN + labelWidth, y, width - labelWidth, rowHeight).fill('#FFFFFF');
    doc.rect(MARGIN, y, 2.5, rowHeight).fill(GOLD);
    doc.fillColor(MUTED).font('Helvetica').fontSize(7.5).text(String(label).toUpperCase(), MARGIN + 10, y + 7, {
      width: labelWidth - 16,
      height: rowHeight - 10,
      ellipsis: true,
    });
    doc.fillColor(INK).font('Helvetica').fontSize(10).text(value, MARGIN + labelWidth + 10, y + 6, {
      width: width - labelWidth - 18,
    });
    doc.restore();
    y += rowHeight;
    doc.moveTo(MARGIN, y).lineTo(MARGIN + width, y).strokeColor(LINE).lineWidth(0.4).stroke();
  });
  return y + 8;
}

function drawTable(doc, columns, rows, startY, openPage) {
  const width = doc.page.width - MARGIN * 2;
  const preferred = measureColumns(doc, columns, rows);
  const widths = fitWidths(preferred, columns, width);
  let y = startY;

  const headerHeight = () => {
    doc.font('Helvetica-Bold').fontSize(8);
    let tallest = 11;
    columns.forEach((column, index) => {
      tallest = Math.max(tallest, doc.heightOfString(column.header, { width: widths[index] - 14 }));
    });
    return Math.min(40, Math.max(24, tallest + 12));
  };

  const paintHeaderRow = () => {
    const rowHeight = headerHeight();
    if (y + rowHeight > contentBottom(doc)) {
      openPage();
      y = 96;
    }
    const top = y;
    doc.save();
    doc.rect(MARGIN, top, width, rowHeight).fill(GREEN);
    let x = MARGIN;
    columns.forEach((column, index) => {
      const align = isMeasure(column) ? 'right' : 'left';
      doc.font('Helvetica-Bold').fontSize(8);
      const textHeight = doc.heightOfString(column.header, { width: widths[index] - 14 });
      doc.fillColor(CREAM).text(column.header, x + 7, top + (rowHeight - textHeight) / 2, {
        width: widths[index] - 14,
        height: textHeight + 1,
        align,
        ellipsis: true,
      });
      x += widths[index];
    });
    doc.restore();
    y = top + rowHeight;
    doc.moveTo(MARGIN, y).lineTo(MARGIN + width, y).strokeColor(GOLD).lineWidth(1.4).stroke();
  };

  const rowHeightFor = (row) => {
    doc.font('Helvetica').fontSize(9);
    let tallest = 11;
    columns.forEach((column, index) => {
      const value = displayValue(column, row);
      if (!wraps(column, value)) return;
      const textHeight = doc.heightOfString(value, { width: widths[index] - 14 });
      tallest = Math.max(tallest, Math.min(textHeight, 30));
    });
    return Math.max(22, tallest + 10);
  };

  paintHeaderRow();
  if (!rows.length) {
    doc.font('Helvetica').fontSize(10).fillColor(MUTED).text('Sin registros.', MARGIN, y + 8, {
      width,
      lineBreak: false,
    });
    return y + 28;
  }

  rows.forEach((row, rowIndex) => {
    const rowHeight = rowHeightFor(row);
    if (y + rowHeight > contentBottom(doc)) {
      openPage();
      y = 96;
      paintHeaderRow();
    }
    const top = y;
    if (rowIndex % 2 === 1) doc.rect(MARGIN, top, width, rowHeight).fill(ZEBRA);
    let x = MARGIN;
    columns.forEach((column, index) => {
      const value = displayValue(column, row);
      const align = isMeasure(column) ? 'right' : 'left';
      const wrapped = wraps(column, value);
      doc.font('Helvetica').fontSize(9).fillColor(INK).text(value, x + 7, top + (wrapped ? 5 : (rowHeight - 9) / 2), {
        width: widths[index] - 14,
        height: rowHeight - 8,
        align,
        ellipsis: true,
        lineBreak: wrapped,
      });
      x += widths[index];
    });
    y = top + rowHeight;
    doc.moveTo(MARGIN, y).lineTo(MARGIN + width, y).strokeColor(LINE).lineWidth(0.4).stroke();
  });
  return y + 8;
}

function drawKpis(doc, kpis, startY, newPage) {
  const width = doc.page.width - MARGIN * 2;
  const gap = 8;
  const perRow = 4;
  const boxW = (width - gap * (perRow - 1)) / perRow;
  const boxH = 52;
  let y = startY;
  for (let index = 0; index < kpis.length; index += perRow) {
    if (y + boxH > contentBottom(doc)) {
      newPage();
      y = 96;
    }
    kpis.slice(index, index + perRow).forEach((item, offset) => {
      const x = MARGIN + offset * (boxW + gap);
      doc.save();
      doc.roundedRect(x, y, boxW, boxH, 4).fill('#FFFFFF');
      doc.roundedRect(x, y, boxW, boxH, 4).lineWidth(0.6).strokeColor(LINE).stroke();
      doc.rect(x, y, boxW, 3).fill(GREEN);
      doc.fillColor(MUTED).font('Helvetica').fontSize(7.5).text(String(item.label), x + 8, y + 12, {
        width: boxW - 16,
        lineBreak: false,
        ellipsis: true,
      });
      doc.fillColor(INK).font('Helvetica-Bold').fontSize(11).text(String(item.value), x + 8, y + 26, {
        width: boxW - 16,
        lineBreak: false,
        ellipsis: true,
      });
      doc.restore();
    });
    y += boxH + 10;
  }
  return y + 4;
}

export function buildPdf({ title, subtitle, meta = [], table, note, kpis = [], sections = [] }) {
  return new Promise((resolve, reject) => {
    const columns = table?.columns || [];
    const rows = table?.rows || [];
    const probe = new PDFDocument({ size: 'LETTER', margin: 0 });
    probe.on('data', () => {});
    const preferred = columns.length ? measureColumns(probe, columns, rows) : [];
    const layout = preferred.length ? pickLayout(preferred) : 'portrait';
    probe.end();

    const doc = new PDFDocument({ size: 'LETTER', layout, margin: 0, bufferPages: true });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.info.Title = title;
    doc.info.Author = 'Creativa Coffee Roasters';
    doc.info.Creator = 'Creativa · Beneficio de café';

    const width = () => doc.page.width - MARGIN * 2;
    const openPage = (withHeader = true) => {
      paintBackground(doc);
      if (withHeader) paintHeader(doc, title, subtitle);
    };

    openPage();
    let y = 90;
    const count = rows.length === 1 ? '1 registro' : `${rows.length} registros`;
    const infoLabel = columns.length ? count : (sections.length ? 'Análisis del periodo' : 'Documento de operación');
    y = drawInfo(doc, y, width(), infoLabel);
    if (note) y = drawNote(doc, y, width(), note);
    const continuePage = () => {
      doc.addPage();
      openPage();
    };
    if (meta.length) y = drawMeta(doc, meta, y, continuePage);
    if (kpis.length) y = drawKpis(doc, kpis, y, continuePage);
    if (sections.length) {
      for (const section of sections) {
        if (y + 46 > contentBottom(doc)) {
          continuePage();
          y = 96;
        }
        doc.fillColor(INK).font('Helvetica-Bold').fontSize(12).text(section.title, MARGIN, y, {
          width: width(),
          lineBreak: false,
        });
        y += 18;
        y = drawTable(doc, section.columns, section.rows, y, continuePage);
      }
    } else if (columns.length) {
      drawTable(doc, columns, rows, y, continuePage);
    }

    const range = doc.bufferedPageRange();
    for (let page = range.start; page < range.start + range.count; page += 1) {
      doc.switchToPage(page);
      drawFooter(doc, page + 1, range.count);
    }
    doc.end();
  });
}
