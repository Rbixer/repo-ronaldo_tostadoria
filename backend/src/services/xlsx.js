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

  const header = sheet.getRow(4);
  columns.forEach((column, index) => {
    const cell = header.getCell(index + 1);
    cell.value = column.header;
    cell.font = { name: 'Calibri', bold: true, color: { argb: 'FFEDDAB2' }, size: 10 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3527' } };
    cell.alignment = { vertical: 'middle' };
  });
  header.height = 22;

  rows.forEach((row) => {
    const excelRow = sheet.addRow(columns.map((column) => row[column.key] ?? ''));
    excelRow.eachCell((cell, index) => {
      const column = columns[index - 1];
      if (column?.money) cell.numFmt = '"Q"#,##0.00';
      else if (column?.qty) cell.numFmt = '#,##0.000';
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF2D190F' } };
      cell.border = { bottom: { style: 'hair', color: { argb: 'FFEADCC4' } } };
    });
  });

  sheet.columns = columns.map((column) => ({ width: column.width || 18 }));
  if (columns.length) {
    sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: columns.length } };
    sheet.views = [{ state: 'frozen', ySplit: 4 }];
  }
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
