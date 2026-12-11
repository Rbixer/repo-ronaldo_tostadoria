import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import { formatDateTime } from '../format.js';

const assets = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../assets');
const logoPath = path.join(assets, 'logo-green.png');

function paintHeader(doc, title, subtitle) {
  doc.save();
  doc.rect(0, 0, doc.page.width, 92).fill('#1E3527');
  doc.rect(0, 92, doc.page.width, 6).fill('#B8924C');
  try {
    doc.image(logoPath, 40, 14, { height: 64 });
  } catch {
    doc.fillColor('#EDDAB2').font('Helvetica-Bold').fontSize(14).text('CREATIVA', 48, 36);
  }
  doc.fillColor('#EDDAB2').font('Helvetica-Bold').fontSize(16).text(title, 250, 30, {
    width: 310,
    align: 'right',
  });
  doc.font('Helvetica').fontSize(9).fillColor('#EDDAB2').text(subtitle || 'Beneficio de café', 250, 54, {
    width: 310,
    align: 'right',
  });
  doc.restore();
  doc.y = 118;
  doc.fillColor('#2D190F');
}

function drawTable(doc, drawPageChrome, table) {
  if (!table?.columns?.length) return;
  const columns = table.columns;
  const usable = 532;
  const widths = columns.map((column) => column.width || usable / columns.length);
  const scale = usable / widths.reduce((sum, width) => sum + width, 0);
  const finalWidths = widths.map((width) => width * scale);

  const drawRow = (values, header = false) => {
    const height = header ? 22 : 20;
    if (doc.y + height > 730) {
      doc.addPage();
      drawPageChrome();
      doc.y = 118;
    }
    const y = doc.y;
    let x = 40;
    if (header) doc.rect(40, y, 532, height).fill('#1E3527');
    values.forEach((value, index) => {
      doc
        .font(header ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(8)
        .fillColor(header ? '#EDDAB2' : '#2D190F')
        .text(String(value ?? ''), x + 4, y + 6, { width: finalWidths[index] - 8, ellipsis: true, lineBreak: false });
      x += finalWidths[index];
    });
    doc.y = y + height;
    if (!header) {
      doc.moveTo(40, doc.y).lineTo(572, doc.y).strokeColor('#EADCC4').lineWidth(0.4).stroke();
    }
  };

  drawRow(columns.map((column) => column.header), true);
  for (const row of table.rows) drawRow(columns.map((column) => row[column.key]));
  if (!table.rows.length) {
    doc.moveDown(0.4).font('Helvetica').fontSize(10).fillColor('#6A6A44').text('Sin registros en este apartado.');
  }
}

function drawKpis(doc, drawPageChrome, kpis) {
  const boxW = 128;
  const boxH = 52;
  const gap = 6;
  for (let index = 0; index < kpis.length; index += 4) {
    if (doc.y + boxH > 730) {
      doc.addPage();
      drawPageChrome();
      doc.y = 118;
    }
    const y = doc.y;
    kpis.slice(index, index + 4).forEach((item, offset) => {
      const x = 40 + offset * (boxW + gap);
      doc.save();
      doc.roundedRect(x, y, boxW, boxH, 4).lineWidth(0.6).strokeColor('#E4DDD2').stroke();
      doc.rect(x, y, boxW, 3).fill('#1E3527');
      doc.fillColor('#6A6A44').font('Helvetica').fontSize(7).text(item.label, x + 8, y + 10, { width: boxW - 16, lineBreak: false });
      doc.fillColor('#1C1612').font('Helvetica-Bold').fontSize(11).text(String(item.value), x + 8, y + 26, { width: boxW - 16, lineBreak: false });
      doc.restore();
    });
    doc.y = y + boxH + 10;
  }
}

function drawPair(doc, x, y, pair) {
  const [label, value] = pair;
  doc.font('Helvetica').fontSize(8).fillColor('#6A6A44').text(String(label || ''), x, y, { width: 250, lineBreak: false });
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#1C1612').text(String(value ?? '—'), x, y + 14, { width: 250, lineBreak: false });
}

export function buildPdf({ title, subtitle, meta = [], table, note, kpis = [], sections = [] }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'LETTER', margin: 40, bufferPages: true });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.info.Title = title;
    doc.info.Author = 'Creativa Coffee Roasters';

    const drawPageChrome = () => paintHeader(doc, title, subtitle);

    drawPageChrome();
    doc.font('Helvetica').fontSize(8).fillColor('#6A6A44').text(`Generado ${formatDateTime(new Date())}`, 40, 108, {
      width: 532,
      align: 'right',
    });
    doc.y = 124;

    if (meta.length) {
      let y = 124;
      for (let index = 0; index < meta.length; index += 2) {
        if (y > 700) {
          doc.addPage();
          drawPageChrome();
          y = 124;
        }
        drawPair(doc, 40, y, meta[index]);
        if (meta[index + 1]) drawPair(doc, 310, y, meta[index + 1]);
        y += 38;
      }
      doc.y = y + 6;
    }

    if (note) {
      const noteHeight = Math.max(34, 18 + Math.ceil(note.length / 95) * 12);
      const noteY = doc.y;
      doc.save();
      doc.roundedRect(40, noteY, 532, noteHeight, 6).fill('#F8EFD8');
      doc.fillColor('#2D190F').font('Helvetica-Bold').fontSize(9).text(note, 52, noteY + 10, { width: 508 });
      doc.restore();
      doc.y = noteY + noteHeight + 14;
    }

    if (kpis.length) drawKpis(doc, drawPageChrome, kpis);

    if (sections.length) {
      for (const section of sections) {
        if (doc.y + 46 > 730) {
          doc.addPage();
          drawPageChrome();
          doc.y = 118;
        }
        doc.moveDown(0.4).fillColor('#1E3527').font('Helvetica-Bold').fontSize(12).text(section.title, 40, doc.y, { width: 532 });
        doc.moveDown(0.3);
        drawTable(doc, drawPageChrome, { columns: section.columns, rows: section.rows });
        doc.moveDown(0.4);
      }
    } else if (table?.columns?.length) {
      drawTable(doc, drawPageChrome, table);
    }

    const range = doc.bufferedPageRange();
    for (let page = range.start; page < range.start + range.count; page += 1) {
      doc.switchToPage(page);
      doc.font('Helvetica').fontSize(8).fillColor('#6A6A44').text(
        `Creativa Coffee Roasters  ·  Beneficio de café  ·  Página ${page + 1} de ${range.count}`,
        40,
        758,
        { width: 532, align: 'center', lineBreak: false },
      );
    }
    doc.end();
  });
}
