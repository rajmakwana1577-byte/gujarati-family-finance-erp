import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { getCSVCell } from './format';

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportToJSON(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  downloadBlob(blob, filename);
}

// Adds UTF-8 BOM so Gujarati characters open cleanly in Microsoft Excel & Google Sheets
export function exportToCSV(headers: string[], rows: Array<Array<unknown>>, filename: string): void {
  const lines = [
    headers.map(getCSVCell).join(','),
    ...rows.map((row) => row.map(getCSVCell).join(',')),
  ];
  const bom = '\uFEFF';
  const blob = new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, filename);
}

export function exportToExcel(
  sheets: Array<{ name: string; headers: string[]; rows: Array<Array<unknown>> }>,
  filename: string
): void {
  const wb = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const aoa = [sheet.headers, ...sheet.rows];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    // Auto column widths with room for Gujarati text
    ws['!cols'] = sheet.headers.map((h, colIdx) => {
      let maxLen = h.length;
      for (const r of sheet.rows) {
        const len = String(r[colIdx] ?? '').length;
        if (len > maxLen) maxLen = len;
      }
      return { wch: Math.min(42, Math.max(12, maxLen + 4)) };
    });
    const safeName = sheet.name.replace(/[:\\/?*[\]]/g, '').slice(0, 31) || 'Report';
    XLSX.utils.book_append_sheet(wb, ws, safeName);
  }
  XLSX.writeFile(wb, filename);
}

// Renders a DOM report element using the browser's native HarfBuzz shaping
// so Gujarati ligatures/conjuncts render with 100% fidelity inside the A4 PDF.
export async function exportElementToGujaratiPDF(
  element: HTMLElement,
  filename: string
): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
    logging: false,
    windowWidth: element.scrollWidth,
  });

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 10;
  const printableWidth = pageWidth - margin * 2;
  const printableHeight = pageHeight - margin * 2;

  const imgWidth = printableWidth;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;

  const imgData = canvas.toDataURL('image/jpeg', 0.92);

  if (imgHeight <= printableHeight) {
    pdf.addImage(imgData, 'JPEG', margin, margin, imgWidth, imgHeight);
  } else {
    // Slice across multiple A4 pages cleanly
    const pageCanvas = document.createElement('canvas');
    const pageCtx = pageCanvas.getContext('2d');
    const pxPerMm = canvas.width / imgWidth;
    const sliceHeightPx = Math.floor(printableHeight * pxPerMm);

    let yOffset = 0;
    let pageIdx = 0;
    while (yOffset < canvas.height) {
      const currentSliceH = Math.min(sliceHeightPx, canvas.height - yOffset);
      pageCanvas.width = canvas.width;
      pageCanvas.height = currentSliceH;
      if (pageCtx) {
        pageCtx.fillStyle = '#ffffff';
        pageCtx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        pageCtx.drawImage(
          canvas,
          0,
          yOffset,
          canvas.width,
          currentSliceH,
          0,
          0,
          canvas.width,
          currentSliceH
        );
      }
      const sliceData = pageCanvas.toDataURL('image/jpeg', 0.92);
      const sliceMmH = currentSliceH / pxPerMm;
      if (pageIdx > 0) pdf.addPage();
      pdf.addImage(sliceData, 'JPEG', margin, margin, imgWidth, sliceMmH);
      yOffset += currentSliceH;
      pageIdx += 1;
    }
  }

  pdf.save(filename);
}

// Compress uploaded receipt / avatar image to store safely inside IndexedDB
export function compressImageFile(file: File, maxDim = 1280, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ફાઇલ વાંચી શકાઈ નથી'));
    reader.onload = () => {
      const result = String(reader.result || '');
      if (!file.type.startsWith('image/')) {
        resolve(result);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(result);
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}
