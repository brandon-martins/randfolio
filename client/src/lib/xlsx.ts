import { strToU8, zipSync } from 'fflate';
import type { CsvCell } from './csv';

/** The media type of an Excel workbook. */
export const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

/** Escapes the five characters that XML reserves, and drops characters XML cannot hold. */
export function xmlText(text: string): string {
  const kept = Array.from(text, (char) => {
    const code = char.codePointAt(0) ?? 0;
    const allowed = code >= 0x20 || code === 0x09 || code === 0x0a || code === 0x0d;
    return allowed && code !== 0xfffe && code !== 0xffff ? char : '';
  }).join('');
  return kept
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/** The column letters for a zero-based column number: 0 is A, 25 is Z, 26 is AA. */
export function columnLetters(index: number): string {
  let letters = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    letters = String.fromCharCode(65 + ((n - 1) % 26)) + letters;
  }
  return letters;
}

/** Style numbers from styles.xml: 0 plain, 1 heading, 2 whole number, 3 two decimals. */
const STYLE_HEADING = 1;
const STYLE_WHOLE = 2;
const STYLE_DECIMALS = 3;

/** One cell of the sheet. Text is stored as text, so a name such as =1+1 can never run. */
function cellXml(cell: CsvCell, ref: string, heading: boolean): string {
  if (cell === null || (typeof cell === 'number' && !Number.isFinite(cell))) return '';
  if (typeof cell === 'number') {
    const style = Number.isInteger(cell) ? STYLE_WHOLE : STYLE_DECIMALS;
    return `<c r="${ref}" s="${style}"><v>${cell}</v></c>`;
  }
  const style = heading ? ` s="${STYLE_HEADING}"` : '';
  return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${xmlText(cell)}</t></is></c>`;
}

/** A column wide enough for its longest entry, between 10 and 50 characters. */
function widthOf(
  column: number,
  headings: readonly string[],
  rows: readonly (readonly CsvCell[])[],
) {
  const lengths = [headings[column] ?? '', ...rows.map((row) => String(row[column] ?? ''))];
  const longest = Math.max(...lengths.map((text) => text.length));
  return Math.min(50, Math.max(10, longest + 2));
}

/** Builds the sheet: a bold heading row that stays in view, then one row per record. */
function sheetXml(headings: readonly string[], rows: readonly (readonly CsvCell[])[]): string {
  const all = [headings, ...rows];
  const body = all
    .map((row, r) => {
      const cells = row
        .map((cell, c) => cellXml(cell, `${columnLetters(c)}${r + 1}`, r === 0))
        .join('');
      return `<row r="${r + 1}">${cells}</row>`;
    })
    .join('');
  const columns = headings
    .map(
      (_, c) =>
        `<col min="${c + 1}" max="${c + 1}" width="${widthOf(c, headings, rows)}" customWidth="1"/>`,
    )
    .join('');
  return (
    `${XML_HEAD}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${columns}</cols><sheetData>${body}</sheetData></worksheet>`
  );
}

const STYLES = `${XML_HEAD}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const CONTENT_TYPES = `${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;

const ROOT_RELS = `${XML_HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;

const WORKBOOK_RELS = `${XML_HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;

/**
 * Builds an Excel workbook with one sheet. Numbers are real numbers and text is real text, so it
 * opens the same way whatever the computer's regional settings are.
 */
export function toXlsx(
  sheetName: string,
  headings: readonly string[],
  rows: readonly (readonly CsvCell[])[],
): Uint8Array {
  const workbook =
    `${XML_HEAD}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ` +
    `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets><sheet name="${xmlText(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`;
  return zipSync({
    '[Content_Types].xml': strToU8(CONTENT_TYPES),
    '_rels/.rels': strToU8(ROOT_RELS),
    'xl/workbook.xml': strToU8(workbook),
    'xl/_rels/workbook.xml.rels': strToU8(WORKBOOK_RELS),
    'xl/styles.xml': strToU8(STYLES),
    'xl/worksheets/sheet1.xml': strToU8(sheetXml(headings, rows)),
  });
}
