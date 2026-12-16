import { BRAND } from "@/config/brand";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { format } from "@/lib/date-utils";

const MONTHS = {
  jan: "01", january: "01",
  feb: "02", february: "02",
  mar: "03", march: "03",
  apr: "04", april: "04",
  may: "05",
  jun: "06", june: "06",
  jul: "07", july: "07",
  aug: "08", august: "08",
  sep: "09", sept: "09", september: "09",
  oct: "10", october: "10",
  nov: "11", november: "11",
  dec: "12", december: "12",
};

function parseFlexibleDate(str) {
  if (!str) return null;
  const clean = str.replace(/(\d+)(st|nd|rd|th)/gi, "$1").trim();

  // Numeric: DD-MM-YYYY or DD/MM/YYYY or YYYY-MM-DD
  let m = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) {
    return `${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}-${m[3]}`;
  }
  m = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (m) {
    return `${m[3].padStart(2, "0")}-${m[2].padStart(2, "0")}-${m[1]}`;
  }

  // Month name: "Nov 15, 2026" or "December 1, 2026"
  m = clean.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m) {
    const mon = MONTHS[m[1].toLowerCase()];
    if (mon) return `${m[2].padStart(2, "0")}-${mon}-${m[3]}`;
  }

  // Day Month Year: "15 Nov 2026"
  m = clean.match(/^(\d{1,2})\s+([A-Za-z]+),?\s+(\d{4})$/);
  if (m) {
    const mon = MONTHS[m[2].toLowerCase()];
    if (mon) return `${m[1].padStart(2, "0")}-${mon}-${m[3]}`;
  }

  return null;
}

/**
 * Normalizes a date-range or filter string into a clean filename-safe label
 * (e.g. "Nov 15, 2026 - Dec 14, 2026" -> "15-11-2026 to 14-12-2026").
 */
export function normalizeFilterLabel(raw) {
  if (!raw || typeof raw !== "string") return "";
  const text = raw.trim();
  if (!text || /^all\s*time$/i.test(text)) return "";

  const rangeMatch = text.match(
    /([A-Za-z]{3,9}\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}|\d{1,2}[-/]\d{1,2}[-/]\d{4}|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})\s*(?:-|–|—|\bto\b)\s*([A-Za-z]{3,9}\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}|\d{1,2}[-/]\d{1,2}[-/]\d{4}|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})/i,
  );
  if (rangeMatch) {
    const start = parseFlexibleDate(rangeMatch[1]);
    const end = parseFlexibleDate(rangeMatch[2]);
    if (start && end) {
      return start === end ? start : `${start} to ${end}`;
    }
  }

  const single = parseFlexibleDate(text);
  if (single) return single;

  return text.replace(/[<>:"/\\|?*]+/g, "-").replace(/\s+/g, " ").trim();
}

/**
 * Detects an active date range or filter label from the visible page UI.
 */
export function detectActiveFilterLabel() {
  if (typeof document === "undefined") return "";
  const candidates = document.querySelectorAll(
    "[data-date-range], button, [role='combobox']",
  );
  const rangeRegex =
    /([A-Za-z]{3,9}\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}|\d{1,2}[-/]\d{1,2}[-/]\d{4})\s*(?:-|–|—|\bto\b)\s*([A-Za-z]{3,9}\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}|\d{1,2}[-/]\d{1,2}[-/]\d{4})/i;

  for (const el of candidates) {
    const txt = (el.textContent || "").trim();
    if (!txt || txt.length > 80) continue;
    if (rangeRegex.test(txt)) {
      const normalized = normalizeFilterLabel(txt);
      if (normalized) return normalized;
    }
  }
  return "";
}

/**
 * Generates a human-friendly filename with active filter or current date in brackets.
 */
export function buildSmartFileName(baseName, orgName = "", filterLabel = "") {
  const cleanOrg = (orgName || BRAND.name)
    .replace(/[<>:"/\\|?*]+/g, "")
    .trim();
  const cleanBase = (baseName || "Export")
    .replace(/[<>:"/\\|?*]+/g, "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const resolvedFilter =
    normalizeFilterLabel(filterLabel) ||
    detectActiveFilterLabel() ||
    format(new Date(), "dd-MM-yyyy");

  const prefix = cleanOrg ? `${cleanOrg} ${cleanBase}` : cleanBase;
  return `${prefix} (${resolvedFilter})`;
}

const generateFileName = (orgName, baseName, extension, filterLabel = "") =>
  `${buildSmartFileName(baseName, orgName, filterLabel)}.${extension}`;

/**
 * Exports data to CSV
 */
export const exportToCSV = (data, fileName, orgName = "", filterLabel = "") => {
  if (!data || data.length === 0) return;

  const csv = Papa.unparse(data);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");

  if (link.download !== undefined) {
    const url = URL.createObjectURL(blob);
    const fullFileName = generateFileName(orgName, fileName, "csv", filterLabel);
    link.setAttribute("href", url);
    link.setAttribute("download", fullFileName);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
};

/**
 * Exports data to Excel
 */
export const exportToExcel = (data, fileName, orgName = "", filterLabel = "") => {
  if (!data || data.length === 0) return;

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Data_Export");

  const max_width = data.reduce(
    (w, r) =>
      Math.max(
        w,
        ...Object.values(r).map((v) => (v ? v.toString().length : 0)),
      ),
    10,
  );
  worksheet["!cols"] = Object.keys(data[0] || {}).map(() => ({
    wch: max_width + 5,
  }));

  const fullFileName = generateFileName(orgName, fileName, "xlsx", filterLabel);
  XLSX.writeFile(workbook, fullFileName);
};
