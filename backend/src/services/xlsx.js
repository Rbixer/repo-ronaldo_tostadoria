import ExcelJS from 'exceljs';

function fillSheet(sheet, title, columns, rows) {
  sheet.mergeCells(1, 1, 1, Math.max(columns.length, 1));
  const brand = sheet.getCell(1, 1);
  brand.value = 'CREATIVA COFFEE ROASTERS';
  brand.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FF1E3527' } };
  sheet.mergeCells(2, 1, 2, Math.max(columns.length, 1));
  const heading = sheet.getCell(2, 1);
  heading.value = title;
  heading.font = { name: 'Calibri', size: 12, color: { argb: 'FF664522' } };
  sheet.getRow(3).height = 8;

  const measureKeys = new Set(['rendimiento', 'humedad', 'calidad', 'catacion', 'horas']);
  const numeric = (column) => Boolean(column?.money || column?.qty || column?.numeric || measureKeys.has(column?.key));

  const header = sheet.getRow(4);
  columns.forEach((column, index) => {
    const cell = header.getCell(index + 1);
    cell.value = column.header;
    cell.font = { name: 'Calibri', bold: true, color: { argb: 'FFEDDAB2' }, size: 10 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3527' } };
    cell.alignment = { vertical: 'middle', horizontal: numeric(column) ? 'right' : 'left', wrapText: true };
    cell.border = { bottom: { style: 'medium', color: { argb: 'FFB8924C' } } };
  });
  header.height = 30;

  rows.forEach((row, rowIndex) => {
    const excelRow = sheet.addRow(columns.map((column) => {
      const value = row[column.key] ?? '';
      if (!numeric(column) || value === '') return value;
      const number = Number(value);
      return Number.isFinite(number) ? number : value;
    }));
    excelRow.height = 18;
    columns.forEach((column, index) => {
      const cell = excelRow.getCell(index + 1);
      if (column?.money) cell.numFmt = '"Q"#,##0.00';
      else if (column?.qty) cell.numFmt = '#,##0.000';
      else if (numeric(column)) cell.numFmt = '#,##0.00';
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF2D190F' } };
      cell.alignment = { vertical: 'middle', horizontal: numeric(column) ? 'right' : 'left' };
      cell.border = { bottom: { style: 'hair', color: { argb: 'FFE4D7C2' } } };
      if (rowIndex % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF7F3EA' } };
      }
    });
  });

  sheet.columns = columns.map((column) => ({ width: column.width || 18 }));
  if (columns.length) {
    sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: columns.length } };
    sheet.views = [{ state: 'frozen', ySplit: 4 }];
  }
  sheet.pageSetup = {
    paperSize: 1,
    orientation: columns.length >= 8 ? 'landscape' : 'portrait',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    horizontalCentered: true,
    printTitlesRow: '1:4',
  };
  sheet.headerFooter = {
    oddFooter: '&LCreativa Coffee Roasters&CBeneficio de café&RPágina &P de &N',
  };
  return sheet;
}

export async function buildXlsx({ title, sheetName, columns, rows, sheets }) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Creativa Coffee Roasters';
  workbook.created = new Date();
  const pages = sheets?.length ? sheets : [{ title, sheetName, columns, rows }];
  for (const page of pages) {
    const sheet = workbook.addWorksheet((page.sheetName || page.title || title).slice(0, 31));
    fillSheet(sheet, page.title || title, page.columns, page.rows);
  }
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
