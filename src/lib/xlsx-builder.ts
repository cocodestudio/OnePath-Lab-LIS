/**
 * Pure TypeScript OOXML (.xlsx) Workbook Builder (Zero Dependencies, 0% Server Load)
 * Produces valid Excel/WPS-compatible .xlsx files with colored headers, column styles,
 * thin borders, auto-filter arrows, frozen panes, and numeric formatting.
 */

export interface XlsxCell {
  value: string | number | null | undefined;
  type?: "string" | "number";
  style?: number;
}

export interface XlsxSheetSpec {
  name: string;
  headers: string[];
  rows: XlsxCell[][];
  totalsRow?: XlsxCell[];
  colWidths?: number[];
  headerStyleIndex?: number;
  freezeTopRow?: boolean;
  autoFilter?: boolean;
  metaBannerRows?: Array<{ cells: XlsxCell[]; height?: number }>;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function xmlEscape(val: unknown): string {
  const str = String(val ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "");
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function indexToColLetter(index: number): string {
  let n = index + 1;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

/**
 * Style indices in xl/styles.xml:
 * 0: Default text (bordered, left)
 * 1: Header Navy Blue (#1E40AF fill, white bold text, centered)
 * 2: Header Forest Emerald (#185E48 fill, white bold text, centered)
 * 3: Index / Center muted cell (#F8FAFC fill, centered)
 * 4: Code badge cell (#EFF6FF fill, bold #1E3A8A text, centered)
 * 5: Currency / Number default (#,##0.00, right)
 * 6: Debit cell (#FEF2F2 fill, #B91C1C bold text, #,##0.00, right)
 * 7: Credit cell (#ECFDF5 fill, #047857 bold text, #,##0.00, right)
 * 8: Due / Warning cell (#FFFBEB fill, #B45309 bold text, #,##0.00, right)
 * 9: Balance Positive / Normal (#F0FDFA fill, #0F766E text, #,##0.00, right)
 * 10: Balance Negative (#FEF2F2 fill, #B91C1C bold text, #,##0.00, right)
 * 11: Status Paid (#DCFCE7 fill, #166534 bold, centered)
 * 12: Status Unpaid (#FEE2E2 fill, #991B1B bold, centered)
 * 13: Status Partial (#FEF3C7 fill, #92400E bold, centered)
 * 14: Status Info (#E0F2FE fill, #075985 bold, centered)
 * 15: Totals Row Label (#E2E8F0 fill, bold #0F172A text)
 * 16: Totals Row Number (#E2E8F0 fill, bold #0F172A text, #,##0.00, right)
 * 17: Banner Title (#0F172A fill, white bold 12pt)
 * 18: Banner Meta (#F1F5F9 fill, #334155 bold 10pt)
 */
export const XLSX_STYLE = {
  DEFAULT: 0,
  HEADER_NAVY: 1,
  HEADER_EMERALD: 2,
  INDEX_CELL: 3,
  CODE_CELL: 4,
  NUM_DEFAULT: 5,
  DEBIT_CELL: 6,
  CREDIT_CELL: 7,
  DUE_CELL: 8,
  BAL_POS: 9,
  BAL_NEG: 10,
  STATUS_PAID: 11,
  STATUS_UNPAID: 12,
  STATUS_PARTIAL: 13,
  STATUS_INFO: 14,
  TOTAL_LABEL: 15,
  TOTAL_NUM: 16,
  BANNER_TITLE: 17,
  BANNER_META: 18,
} as const;

function buildStylesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="#,##0.00"/>
  </numFmts>
  <fonts count="10">
    <font><sz val="10"/><name val="Calibri"/><color rgb="FF0F172A"/></font>
    <font><b/><sz val="10"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font>
    <font><b/><sz val="10"/><name val="Calibri"/><color rgb="FF1E3A8A"/></font>
    <font><b/><sz val="10"/><name val="Calibri"/><color rgb="FFB91C1C"/></font>
    <font><b/><sz val="10"/><name val="Calibri"/><color rgb="FF047857"/></font>
    <font><b/><sz val="10"/><name val="Calibri"/><color rgb="FFB45309"/></font>
    <font><sz val="10"/><name val="Calibri"/><color rgb="FF0F766E"/></font>
    <font><b/><sz val="10"/><name val="Calibri"/><color rgb="FF0F172A"/></font>
    <font><b/><sz val="12"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font>
    <font><b/><sz val="10"/><name val="Calibri"/><color rgb="FF334155"/></font>
  </fonts>
  <fills count="14">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E40AF"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF185E48"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEFF6FF"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF2F2"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFECFDF5"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFFBEB"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF0FDFA"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEE2E2"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF3C7"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF94A3B8"/></left>
      <right style="thin"><color rgb="FF94A3B8"/></right>
      <top style="medium"><color rgb="FF475569"/></top>
      <bottom style="medium"><color rgb="FF475569"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="19">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="3" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="4" fillId="7" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="5" fillId="8" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="6" fillId="9" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="3" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="10" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="11" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="5" fillId="12" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="7" fillId="13" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="164" fontId="7" fillId="13" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="8" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="9" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
  </cellXfs>
</styleSheet>`;
}

function renderCellXml(ref: string, cell: XlsxCell): string {
  const s = cell.style ?? XLSX_STYLE.DEFAULT;
  if (cell.type === "number" && cell.value !== null && cell.value !== undefined && cell.value !== "" && Number.isFinite(Number(cell.value))) {
    return `<c r="${ref}" s="${s}"><v>${Number(cell.value)}</v></c>`;
  }
  const text = xmlEscape(cell.value ?? "");
  return `<c r="${ref}" t="inlineStr" s="${s}"><is><t>${text}</t></is></c>`;
}

function buildWorksheetXml(sheet: XlsxSheetSpec): string {
  const bannerRows = sheet.metaBannerRows || [];
  const headerRowNum = bannerRows.length + 1;
  const colCount = sheet.headers.length;

  // Auto-calculate widths if not fully supplied
  const computedWidths = sheet.headers.map((h, idx) => {
    const preset = sheet.colWidths?.[idx];
    if (preset) return preset;
    let maxLen = h.length;
    for (let r = 0; r < Math.min(sheet.rows.length, 200); r++) {
      const valStr = String(sheet.rows[r]?.[idx]?.value ?? "");
      if (valStr.length > maxLen) maxLen = valStr.length;
    }
    return Math.min(44, Math.max(10, maxLen + 4));
  });

  const freezeY = sheet.freezeTopRow !== false ? headerRowNum : 0;
  const paneXml = freezeY > 0
    ? `<sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane ySplit="${freezeY}" topLeftCell="A${headerRowNum + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    : "";

  const colsXml = `<cols>${computedWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join("")}</cols>`;

  const rowParts: string[] = [];
  let currentRow = 1;

  for (const bRow of bannerRows) {
    const ht = bRow.height ?? 20;
    const cellsXml = bRow.cells
      .map((c, cIdx) => renderCellXml(`${indexToColLetter(cIdx)}${currentRow}`, c))
      .join("");
    rowParts.push(`<row r="${currentRow}" ht="${ht}" customHeight="1">${cellsXml}</row>`);
    currentRow++;
  }

  // Table header row
  const hStyle = sheet.headerStyleIndex ?? XLSX_STYLE.HEADER_NAVY;
  const headerCells = sheet.headers
    .map((h, cIdx) =>
      renderCellXml(`${indexToColLetter(cIdx)}${currentRow}`, {
        value: h,
        type: "string",
        style: hStyle,
      })
    )
    .join("");
  rowParts.push(`<row r="${currentRow}" ht="24" customHeight="1">${headerCells}</row>`);
  currentRow++;

  // Data rows
  for (const row of sheet.rows) {
    const cellsXml = row
      .map((c, cIdx) => renderCellXml(`${indexToColLetter(cIdx)}${currentRow}`, c))
      .join("");
    rowParts.push(`<row r="${currentRow}" ht="19" customHeight="1">${cellsXml}</row>`);
    currentRow++;
  }

  // Totals row
  if (sheet.totalsRow && sheet.totalsRow.length > 0) {
    const totalCellsXml = sheet.totalsRow
      .map((c, cIdx) => renderCellXml(`${indexToColLetter(cIdx)}${currentRow}`, c))
      .join("");
    rowParts.push(`<row r="${currentRow}" ht="22" customHeight="1">${totalCellsXml}</row>`);
    currentRow++;
  }

  const lastColLetter = indexToColLetter(Math.max(0, colCount - 1));
  const lastDataRow = Math.max(headerRowNum, headerRowNum + sheet.rows.length);
  const autoFilterXml =
    sheet.autoFilter !== false && colCount > 0
      ? `<autoFilter ref="A${headerRowNum}:${lastColLetter}${lastDataRow}"/>`
      : "";

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${paneXml}
  ${colsXml}
  <sheetData>${rowParts.join("")}</sheetData>
  ${autoFilterXml}
</worksheet>`;
}

interface ZipEntry {
  nameBytes: Uint8Array;
  data: Uint8Array;
  crc: number;
  offset: number;
}

function writeUInt16LE(buf: Uint8Array, offset: number, val: number): void {
  buf[offset] = val & 0xff;
  buf[offset + 1] = (val >>> 8) & 0xff;
}

function writeUInt32LE(buf: Uint8Array, offset: number, val: number): void {
  buf[offset] = val & 0xff;
  buf[offset + 1] = (val >>> 8) & 0xff;
  buf[offset + 2] = (val >>> 16) & 0xff;
  buf[offset + 3] = (val >>> 24) & 0xff;
}

function buildStoredZip(files: Array<{ name: string; content: string }>): Uint8Array {
  const encoder = new TextEncoder();
  const entries: ZipEntry[] = [];
  let offset = 0;

  const parts: Uint8Array[] = [];
  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const data = encoder.encode(file.content);
    const crc = crc32(data);

    const header = new Uint8Array(30 + nameBytes.length);
    writeUInt32LE(header, 0, 0x04034b50); // Local file header signature
    writeUInt16LE(header, 4, 20); // Version needed
    writeUInt16LE(header, 6, 0x0800); // UTF-8 flag
    writeUInt16LE(header, 8, 0); // Method: Store
    writeUInt16LE(header, 10, 0);
    writeUInt16LE(header, 12, 0);
    writeUInt32LE(header, 14, crc);
    writeUInt32LE(header, 18, data.length);
    writeUInt32LE(header, 22, data.length);
    writeUInt16LE(header, 26, nameBytes.length);
    writeUInt16LE(header, 28, 0);
    header.set(nameBytes, 30);

    entries.push({ nameBytes, data, crc, offset });
    parts.push(header, data);
    offset += header.length + data.length;
  }

  const centralStart = offset;
  let centralSize = 0;
  for (const entry of entries) {
    const cd = new Uint8Array(46 + entry.nameBytes.length);
    writeUInt32LE(cd, 0, 0x02014b50); // Central directory signature
    writeUInt16LE(cd, 4, 20);
    writeUInt16LE(cd, 6, 20);
    writeUInt16LE(cd, 8, 0x0800);
    writeUInt16LE(cd, 10, 0);
    writeUInt16LE(cd, 12, 0);
    writeUInt16LE(cd, 14, 0);
    writeUInt32LE(cd, 16, entry.crc);
    writeUInt32LE(cd, 20, entry.data.length);
    writeUInt32LE(cd, 24, entry.data.length);
    writeUInt16LE(cd, 28, entry.nameBytes.length);
    writeUInt16LE(cd, 30, 0);
    writeUInt16LE(cd, 32, 0);
    writeUInt16LE(cd, 34, 0);
    writeUInt16LE(cd, 36, 0);
    writeUInt32LE(cd, 38, 0);
    writeUInt32LE(cd, 42, entry.offset);
    cd.set(entry.nameBytes, 46);
    parts.push(cd);
    centralSize += cd.length;
  }

  const eocd = new Uint8Array(22);
  writeUInt32LE(eocd, 0, 0x06054b50);
  writeUInt16LE(eocd, 4, 0);
  writeUInt16LE(eocd, 6, 0);
  writeUInt16LE(eocd, 8, entries.length);
  writeUInt16LE(eocd, 10, entries.length);
  writeUInt32LE(eocd, 12, centralSize);
  writeUInt32LE(eocd, 16, centralStart);
  writeUInt16LE(eocd, 20, 0);
  parts.push(eocd);

  const totalLen = parts.reduce((acc, p) => acc + p.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

export function buildXlsxWorkbookBytes(sheets: XlsxSheetSpec[]): Uint8Array {
  const safeSheets = sheets.map((s, idx) => ({
    ...s,
    safeName: (s.name || `Sheet${idx + 1}`).replace(/[:\\/?*\[\]]/g, " ").trim().slice(0, 31) || `Sheet${idx + 1}`,
  }));

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${safeSheets
    .map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
    .join("\n  ")}
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${safeSheets
      .map((s, i) => `<sheet name="${xmlEscape(s.safeName)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
      .join("\n    ")}
  </sheets>
</workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${safeSheets
    .map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`)
    .join("\n  ")}
  <Relationship Id="rId${safeSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const files: Array<{ name: string; content: string }> = [
    { name: "[Content_Types].xml", content: contentTypes },
    { name: "_rels/.rels", content: rootRels },
    { name: "xl/workbook.xml", content: workbook },
    { name: "xl/_rels/workbook.xml.rels", content: workbookRels },
    { name: "xl/styles.xml", content: buildStylesXml() },
    ...safeSheets.map((s, i) => ({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      content: buildWorksheetXml(s),
    })),
  ];

  return buildStoredZip(files);
}
