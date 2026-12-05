// cyrix-nav-kit v3 — types for xlsx.js.
export type XlsxColumn = { header: string; key: string; numeric?: boolean }
export function writeBook(sheets: Array<{ name: string; columns: XlsxColumn[]; rows: Array<Record<string, unknown>> }>): Promise<Blob>
export function writeSheet(o: { sheetName?: string; columns: XlsxColumn[]; rows: Array<Record<string, unknown>> }): Promise<Blob>
export function saveBlob(blob: Blob, filename: string): void
