export function generateUid(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}-${ts}-${rand}`;
}

export function generateDocCode(prefix: string, dateStr?: string, existingCodes: string[] = []): string {
  const year = (dateStr && /^\d{4}/.test(dateStr) ? dateStr.slice(0, 4) : String(new Date().getFullYear()));
  const base = `${prefix}-${year}-`;
  let maxSeq = 0;
  for (const code of existingCodes) {
    if (code.startsWith(base)) {
      const num = parseInt(code.slice(base.length), 10);
      if (!Number.isNaN(num) && num > maxSeq) maxSeq = num;
    }
  }
  return `${base}${String(maxSeq + 1).padStart(4, '0')}`;
}
