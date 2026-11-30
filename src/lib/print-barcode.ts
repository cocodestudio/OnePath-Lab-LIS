import JsBarcode from "jsbarcode";

export type ThermalLabelPresetId = "50x25" | "38x25" | "50x30" | "40x30" | "50x38" | "a4";

export interface ThermalLabelPreset {
  id: ThermalLabelPresetId;
  label: string;
  widthMm: number;
  heightMm: number;
  mode: "thermal" | "a4";
}

export const THERMAL_LABEL_PRESETS: ThermalLabelPreset[] = [
  { id: "50x25", label: '50 x 25 mm (2" x 1" Thermal)', widthMm: 50, heightMm: 25, mode: "thermal" },
  { id: "38x25", label: '38 x 25 mm (1.5" x 1" Thermal)', widthMm: 38, heightMm: 25, mode: "thermal" },
  { id: "50x30", label: "50 x 30 mm (Thermal Roll)", widthMm: 50, heightMm: 30, mode: "thermal" },
  { id: "40x30", label: "40 x 30 mm (Thermal Roll)", widthMm: 40, heightMm: 30, mode: "thermal" },
  { id: "50x38", label: '50 x 38 mm (2" x 1.5" Thermal)', widthMm: 50, heightMm: 38, mode: "thermal" },
  { id: "a4", label: "A4 Sheet (3-Across Stickers)", widthMm: 62, heightMm: 28, mode: "a4" },
];

export function resolveThermalLabelPreset(presetId?: string | null): ThermalLabelPreset {
  return THERMAL_LABEL_PRESETS.find((p) => p.id === presetId) || THERMAL_LABEL_PRESETS[0];
}

export function getSavedThermalLabelPreset(): ThermalLabelPresetId {
  if (typeof window !== "undefined") {
    try {
      const saved = localStorage.getItem("lis_thermal_label_size") as ThermalLabelPresetId | null;
      if (saved && THERMAL_LABEL_PRESETS.some((p) => p.id === saved)) {
        return saved;
      }
    } catch {}
  }
  return "50x25";
}

export function saveThermalLabelPreset(presetId: ThermalLabelPresetId): void {
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem("lis_thermal_label_size", presetId);
    } catch {}
  }
}

export interface PrintableBarcodeLabel {
  code: string;
  tubeType?: string;
  specimenType?: string;
  title?: string;
  patientName?: string;
  patientAge?: string | number;
  patientGender?: string;
  patientId?: string;
  refDoctor?: string;
  collectionCenter?: string;
  date?: string;
  labName?: string;
  isBatchRoll?: boolean;
}

/**
 * Generates an inclusive sequential range of pre-printed batch barcodes
 * between `fromCode` and `toCode` (e.g., "0000101" to "0000200" or "OPL-0001" to "OPL-0050").
 */
export function generateBatchBarcodeRange(
  fromCode: string,
  toCode: string,
  maxCount = 500
): { barcodes: string[]; error?: string } {
  const fromTrimmed = (fromCode || "").trim();
  const toTrimmed = (toCode || "").trim();
  if (!fromTrimmed || !toTrimmed) {
    return { barcodes: [], error: "Both From and To barcode numbers are required." };
  }

  const fromMatch = fromTrimmed.match(/^(.*?)(\d+)$/);
  const toMatch = toTrimmed.match(/^(.*?)(\d+)$/);
  if (!fromMatch || !toMatch) {
    return { barcodes: [], error: "From and To barcodes must end with digits (e.g. 0000101 or OPL-0001)." };
  }

  const fromPrefix = fromMatch[1];
  const toPrefix = toMatch[1];
  if (fromPrefix !== toPrefix) {
    return { barcodes: [], error: `Prefix mismatch ("${fromPrefix || "none"}" vs "${toPrefix || "none"}").` };
  }

  const startNum = parseInt(fromMatch[2], 10);
  const endNum = parseInt(toMatch[2], 10);
  if (isNaN(startNum) || isNaN(endNum) || endNum < startNum) {
    return { barcodes: [], error: "Ending barcode number must be greater than or equal to starting number." };
  }

  const total = endNum - startNum + 1;
  if (total > maxCount) {
    return { barcodes: [], error: `Maximum ${maxCount} batch stickers can be printed at once.` };
  }

  const padLen = Math.max(fromMatch[2].length, toMatch[2].length);
  const barcodes: string[] = [];
  for (let n = startNum; n <= endNum; n++) {
    barcodes.push(`${fromPrefix}${String(n).padStart(padLen, "0")}`);
  }

  return { barcodes };
}

export interface PrintBarcodeOptions {
  labels: PrintableBarcodeLabel[];
  copiesPerLabel?: number;
  sheetTitle?: string;
  mode?: "thermal" | "a4";
  thermalPreset?: ThermalLabelPresetId;
}

/**
 * Generates pure vector SVG markup for a Code 128 barcode using JsBarcode.
 */
export function generateBarcodeSvgString(
  code: string,
  width = 1.15,
  height = 26
): string {
  if (typeof document === "undefined") {
    return `<div style="font-family:monospace;font-size:11px;font-weight:bold;text-align:center;">${code}</div>`;
  }

  const cleanCode = (code || "").trim();
  if (!cleanCode) return "";

  try {
    const svgNode = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    JsBarcode(svgNode, cleanCode, {
      format: "CODE128",
      width,
      height,
      displayValue: false, // We render custom crisp typographic text below
      margin: 0,
      background: "transparent",
      lineColor: "#000000",
    });
    return new XMLSerializer().serializeToString(svgNode);
  } catch (err) {
    console.error("JsBarcode SVG generation error:", err);
    return `<div style="font-family:monospace;font-size:11px;font-weight:bold;text-align:center;letter-spacing:1px;">${cleanCode}</div>`;
  }
}

/**
 * High-precision laboratory specimen barcode label printing.
 * - A4 mode: Formats stickers to 62mm x 28mm (max-width: 196mm grid) fitting 3 labels across on A4 sheet.
 * - Thermal mode: Formats 1-sticker-per-page exact physical dimensions (@page size: Wmm Hmm; margin: 0)
 *   with high-contrast #000000 vector CODE128 SVG so ANY thermal barcode printer (TSC, Zebra, Xprinter,
 *   TVS, Godex, Citizen, Brother, Honeywell) prints sharp adhesive stickers without blank feeds.
 */
export function printBarcodeLabels({
  labels,
  copiesPerLabel = 1,
  sheetTitle = "Specimen Barcode Labels",
  mode = "a4",
  thermalPreset = "50x25",
}: PrintBarcodeOptions): void {
  if (typeof window === "undefined" || !labels || labels.length === 0) return;

  const validLabels = labels.filter((l) => l && l.code && l.code.trim() !== "");
  if (validLabels.length === 0) return;

  const preset = resolveThermalLabelPreset(thermalPreset);
  const isThermal = mode === "thermal" && preset.mode === "thermal";

  // Flatten copies
  const allStickers: PrintableBarcodeLabel[] = [];
  validLabels.forEach((label) => {
    const count = Math.max(1, copiesPerLabel);
    for (let i = 0; i < count; i++) {
      allStickers.push(label);
    }
  });

  // Prepare iframe
  const existingIframe = document.getElementById("lis-barcode-print-iframe");
  if (existingIframe) {
    existingIframe.remove();
  }

  const iframe = document.createElement("iframe");
  iframe.id = "lis-barcode-print-iframe";
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "none";
  iframe.style.visibility = "hidden";

  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentWindow?.document;
  if (!iframeDoc) {
    window.print();
    return;
  }

  const currentDate = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  });

  const currentTime = new Date().toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  const svgBarWidth = isThermal ? (preset.widthMm <= 40 ? 1.0 : 1.15) : 1.15;
  const svgBarHeight = isThermal ? (preset.heightMm >= 30 ? 28 : 22) : 24;
  const thermalBarcodeMm = preset.heightMm >= 38 ? 17 : preset.heightMm >= 30 ? 13 : 10.2;

  // Build HTML for each sticker
  const stickersHtml = allStickers
    .map((item) => {
      const isBatch = Boolean(item.isBatchRoll);
      const lab = (item.labName || "OnePath Lab").trim();
      const pName = isBatch ? lab : (item.patientName || "Patient").trim();
      const pAge = item.patientAge ? `${item.patientAge}Y` : "";
      const pGender = item.patientGender ? item.patientGender.charAt(0).toUpperCase() : "";
      const pAgeGender = isBatch ? "VIAL ROLL" : [pAge, pGender].filter(Boolean).join("/");
      const pId = item.patientId || "";
      const tube = item.tubeType || (isBatch ? "SPECIMEN" : "SPECIMEN");
      const specimen = item.specimenType || "";
      const barcodeSvg = generateBarcodeSvgString(item.code, svgBarWidth, svgBarHeight);

      return `
      <div class="${isThermal ? "thermal-sticker" : "sticker"}">
        <div class="header-row">
          <span class="patient-name">${escapeHtml(pName)}</span>
          <span class="patient-demog">${escapeHtml(pAgeGender)}</span>
        </div>

        <div class="sub-row">
          <span class="pid">${isBatch ? "PRE-PRINTED LABEL" : (pId ? `PID: ${escapeHtml(pId)}` : "")}</span>
          <span class="tube-badge">${escapeHtml(tube)}</span>
        </div>

        <div class="barcode-container">
          ${barcodeSvg}
        </div>

        <div class="barcode-number">
          ${escapeHtml(item.code)}
        </div>

        <div class="footer-row">
          <span class="specimen-label">${escapeHtml(specimen || lab)}</span>
          <span class="timestamp">${currentDate} ${currentTime}</span>
        </div>
      </div>
    `;
    })
    .join("");

  const thermalStyles = `
          @page {
            size: ${preset.widthMm}mm ${preset.heightMm}mm;
            margin: 0 !important;
          }
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
          }
          html, body {
            width: ${preset.widthMm}mm !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #000000 !important;
            font-family: Arial, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .thermal-sticker {
            width: ${preset.widthMm}mm;
            height: ${preset.heightMm}mm;
            max-width: ${preset.widthMm}mm;
            max-height: ${preset.heightMm}mm;
            padding: ${preset.widthMm <= 40 ? "1mm 1.3mm" : "1.2mm 1.8mm"};
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            overflow: hidden;
            background: #ffffff;
            color: #000000;
            page-break-inside: avoid;
            break-inside: avoid;
            page-break-after: always;
            break-after: page;
          }
          .thermal-sticker:last-child {
            page-break-after: auto;
            break-after: auto;
          }
          .header-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 1.5mm;
            line-height: 1.05;
          }
          .patient-name {
            font-size: ${preset.widthMm <= 40 ? "6.2pt" : "7pt"};
            font-weight: 800;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            max-width: ${preset.widthMm <= 40 ? "26mm" : "35mm"};
            color: #000000;
          }
          .patient-demog {
            font-size: ${preset.widthMm <= 40 ? "5.8pt" : "6.5pt"};
            font-weight: 800;
            color: #000000;
            white-space: nowrap;
            flex-shrink: 0;
          }
          .sub-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            font-size: ${preset.widthMm <= 40 ? "5.2pt" : "5.8pt"};
            font-weight: 700;
            color: #000000;
            line-height: 1;
          }
          .pid {
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            max-width: ${preset.widthMm <= 40 ? "22mm" : "29mm"};
          }
          .tube-badge {
            font-size: ${preset.widthMm <= 40 ? "5pt" : "5.6pt"};
            font-weight: 900;
            border: 0.3mm solid #000000;
            padding: 0.15mm 1mm;
            text-transform: uppercase;
            letter-spacing: 0.2px;
            color: #000000;
            flex-shrink: 0;
          }
          .barcode-container {
            display: flex;
            justify-content: center;
            align-items: center;
            width: 100%;
            height: ${thermalBarcodeMm}mm;
            overflow: hidden;
          }
          .barcode-container svg {
            width: auto !important;
            max-width: 100% !important;
            height: ${thermalBarcodeMm}mm !important;
            display: block;
          }
          .barcode-number {
            font-family: "Courier New", Courier, monospace;
            font-size: ${preset.widthMm <= 40 ? "5.8pt" : "6.6pt"};
            font-weight: 900;
            text-align: center;
            letter-spacing: 0.6px;
            color: #000000;
            line-height: 1;
          }
          .footer-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            font-size: ${preset.widthMm <= 40 ? "4.6pt" : "5pt"};
            font-weight: 700;
            color: #000000;
            line-height: 1;
          }
          .specimen-label {
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            max-width: ${preset.widthMm <= 40 ? "19mm" : "27mm"};
          }
          .timestamp {
            white-space: nowrap;
          }
  `;

  const a4Styles = `
          @page {
            size: A4 portrait;
            margin: 6mm 7mm;
          }
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
          }
          html, body {
            background: #ffffff !important;
            color: #000000 !important;
            font-family: Arial, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .grid-container {
            display: flex;
            flex-wrap: wrap;
            align-content: flex-start;
            gap: 4mm 5mm;
            width: 100%;
            max-width: 196mm; /* 210mm A4 minus margins allows exactly 3 stickers across */
          }
          .sticker {
            width: 62mm;
            height: 28mm;
            max-width: 62mm;
            max-height: 28mm;
            padding: 1.8mm 2.2mm;
            border: 0.5px dashed #b0b0b0;
            border-radius: 1.5mm;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            overflow: hidden;
            page-break-inside: avoid;
            break-inside: avoid;
            background: #ffffff;
          }
          .header-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 2mm;
            line-height: 1.1;
          }
          .patient-name {
            font-size: 7.5pt;
            font-weight: 800;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            max-width: 44mm;
            color: #000000;
            text-transform: capitalize;
          }
          .patient-demog {
            font-size: 7pt;
            font-weight: 800;
            color: #111111;
            white-space: nowrap;
            flex-shrink: 0;
          }
          .sub-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            font-size: 6pt;
            font-weight: 700;
            color: #444444;
            line-height: 1;
            margin-top: 0.5mm;
          }
          .tube-badge {
            font-size: 6pt;
            font-weight: 800;
            background: #f0f0f0;
            padding: 0.2mm 1.2mm;
            border-radius: 0.8mm;
            text-transform: uppercase;
            letter-spacing: 0.3px;
          }
          .barcode-container {
            display: flex;
            justify-content: center;
            align-items: center;
            height: 12mm;
            margin: 0.4mm 0;
            overflow: hidden;
          }
          .barcode-container svg {
            max-width: 100%;
            height: 12mm !important;
            display: block;
          }
          .barcode-number {
            font-family: "Courier New", Courier, monospace;
            font-size: 6.8pt;
            font-weight: 900;
            text-align: center;
            letter-spacing: 1px;
            color: #000000;
            line-height: 1;
          }
          .footer-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            font-size: 5.5pt;
            font-weight: 600;
            color: #666666;
            line-height: 1;
            margin-top: 0.4mm;
          }
          .specimen-label {
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            max-width: 35mm;
          }
          .timestamp {
            white-space: nowrap;
          }
          @media print {
            body {
              margin: 0 !important;
              padding: 0 !important;
            }
          }
  `;

  const pageHtml = `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(sheetTitle)}</title>
        <style>
          ${isThermal ? thermalStyles : a4Styles}
        </style>
      </head>
      <body>
        ${isThermal ? stickersHtml : `<div class="grid-container">${stickersHtml}</div>`}
      </body>
    </html>
  `;

  iframeDoc.open();
  iframeDoc.write(pageHtml);
  iframeDoc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch (e) {
      console.error("Barcode print execution error, falling back to window.print():", e);
      window.print();
    }
  }, 100);
}

/**
 * Convenience wrapper for thermal label roll sticker printing across all thermal printers.
 */
export function printThermalBarcodeLabels(
  options: Omit<PrintBarcodeOptions, "mode">
): void {
  printBarcodeLabels({
    ...options,
    mode: options.thermalPreset === "a4" ? "a4" : "thermal",
    thermalPreset: options.thermalPreset || getSavedThermalLabelPreset(),
  });
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
