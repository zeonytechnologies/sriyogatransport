import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface TripRegisterRow {
  date: string;
  vehicleType: string;
  vehicleNo: string;
  transportOffice: string;
  fromTo: string;
  loadingMemoNo: string;
  billNo: string;
  mobile: string;
  lorryHire: number;
  remark: string;
}

export async function exportTripRegisterExcel(
  rows: TripRegisterRow[],
  fileName: string
): Promise<boolean> {
  const sheetData = rows.map((r) => ({
    Date: r.date,
    'Type of Vehicle': r.vehicleType,
    'Vehicle Number': r.vehicleNo,
    'Transport Office': r.transportOffice,
    'From / To': r.fromTo,
    'Loading Memo No': r.loadingMemoNo,
    'Commission Bill No': r.billNo,
    'Mobile Number': r.mobile,
    'Lorry Hire': r.lorryHire,
    Remark: r.remark,
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sheetData);
  XLSX.utils.book_append_sheet(wb, ws, 'Trip Register');
  const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

  if (window.electronAPI) {
    const res = await window.electronAPI.saveBytes({
      defaultName: fileName,
      filters: [{ name: 'Excel Workbook', extensions: ['xlsx'] }],
      bytes: Array.from(new Uint8Array(bytes)),
    });
    return res.saved;
  }

  XLSX.writeFile(wb, fileName);
  return true;
}

export async function exportTripRegisterPDF(
  rows: TripRegisterRow[],
  fileName: string,
  subtitle: string
): Promise<boolean> {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  doc.setFontSize(14);
  doc.text('SRI YOGA TRANSPORT — TRIP REGISTER', 14, 14);
  doc.setFontSize(9);
  doc.text(
    `Hosur | ${subtitle} | Generated: ${new Date().toLocaleDateString('en-IN')}`,
    14,
    20
  );

  autoTable(doc, {
    startY: 24,
    head: [
      [
        'Date',
        'Vehicle Type',
        'Vehicle No',
        'Transport Office',
        'From / To',
        'Memo No',
        'Bill No',
        'Mobile',
        'Lorry Hire',
        'Remark',
      ],
    ],
    body: rows.map((r) => [
      r.date,
      r.vehicleType,
      r.vehicleNo,
      r.transportOffice,
      r.fromTo,
      r.loadingMemoNo,
      r.billNo,
      r.mobile,
      r.lorryHire.toFixed(0),
      r.remark,
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [13, 27, 56] },
  });

  const arrayBuffer = doc.output('arraybuffer');

  if (window.electronAPI) {
    const res = await window.electronAPI.saveBytes({
      defaultName: fileName,
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
      bytes: Array.from(new Uint8Array(arrayBuffer)),
    });
    return res.saved;
  }

  doc.save(fileName);
  return true;
}
