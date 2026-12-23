import { analyseDeal } from '@randfolio/core';
import { unzipSync, strFromU8 } from 'fflate';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import {
  COMMA_FORMAT,
  DEAL_HEADINGS,
  POINT_FORMAT,
  PROPERTY_HEADINGS,
  csvField,
  csvFormatFor,
  dealsCsv,
  dealsXlsx,
  exportFilename,
  propertiesCsv,
  propertiesXlsx,
  toCsv,
} from '../src/lib/csv';
import { GUEST, MEMBER, installFakeApi, savedDeal, savedProperty } from './support/fakeApi';

/** Opens the app at a path, the way following a link or reloading the page would. */
function open(path: string) {
  window.history.pushState(null, '', path);
  return render(<App />);
}

/** Reads a Blob's text; jsdom's Blob has no text() in every version. */
function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(String(reader.result));
    };
    reader.onerror = () => {
      reject(new Error('Could not read the file.'));
    };
    reader.readAsText(blob);
  });
}

/** Splits a CSV made by toCsv into lines, without the byte order mark or the last break. */
function linesOf(csv: string): string[] {
  return csv
    .replace(/^\uFEFF/, '')
    .replace(/\r\n$/, '')
    .split('\r\n');
}

describe('writing a CSV field', () => {
  it('writes plain text and numbers as they are', () => {
    expect(csvField('14 Jacaranda Road')).toBe('14 Jacaranda Road');
    expect(csvField(1_500_000)).toBe('1500000');
    expect(csvField(-8_500)).toBe('-8500');
    expect(csvField(9.6)).toBe('9.6');
  });

  it('leaves a missing value as an empty cell', () => {
    expect(csvField(null)).toBe('');
    expect(csvField(Number.NaN)).toBe('');
  });

  it('quotes text with a comma, a quote or a line break, doubling the quotes', () => {
    expect(csvField('Unit 4, Oak Court')).toBe('"Unit 4, Oak Court"');
    expect(csvField('The "Big" one')).toBe('"The ""Big"" one"');
    expect(csvField('Two\nlines')).toBe('"Two\nlines"');
  });

  it('stops text from being read as a formula', () => {
    expect(csvField('=1+1')).toBe("'=1+1");
    expect(csvField('+27 82 000 0000')).toBe("'+27 82 000 0000");
    expect(csvField('-flat')).toBe("'-flat");
    expect(csvField('@home')).toBe("'@home");
    expect(csvField('\tpadded')).toBe("'\tpadded");
    expect(csvField('=HYPERLINK("http://x","y"),z')).toBe('"\'=HYPERLINK(""http://x"",""y""),z"');
  });
});

describe('building a CSV file', () => {
  it('starts with a byte order mark and ends each row with a Windows break', () => {
    const csv = toCsv(['A', 'B'], [['x', 1]]);
    expect(csv.startsWith('\uFEFFA,B')).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
    expect(linesOf(csv)).toEqual(['A,B', 'x,1']);
  });

  it('writes semicolons and decimal commas for a computer set to a comma decimal mark', () => {
    const csv = toCsv(['A', 'B', 'C'], [['x, y', 9.6, -8500]], COMMA_FORMAT);
    expect(csv.startsWith('\uFEFFA;B;C')).toBe(true);
    expect(linesOf(csv)).toEqual(['A;B;C', 'x, y;9,6;-8500']);
  });

  it('quotes text that holds the semicolon delimiter', () => {
    expect(csvField('Unit 4; Oak Court', COMMA_FORMAT)).toBe('"Unit 4; Oak Court"');
    expect(csvField('Unit 4; Oak Court')).toBe('Unit 4; Oak Court');
  });

  it("chooses the format from the reader's language", () => {
    expect(csvFormatFor('en-US')).toEqual({ delimiter: ',', decimalMark: '.' });
    expect(csvFormatFor('en-ZA')).toEqual({ delimiter: ';', decimalMark: ',' });
    expect(csvFormatFor('de-DE')).toEqual({ delimiter: ';', decimalMark: ',' });
  });

  it('gives a heading row only when there are no records', () => {
    expect(linesOf(toCsv(['A'], []))).toEqual(['A']);
  });
});

describe('the deals file', () => {
  it('has one heading per column and one row per deal, with the same width', () => {
    const csv = dealsCsv([savedDeal(), savedDeal({ id: 'deal-b', name: 'Second' })], POINT_FORMAT);
    const lines = linesOf(csv);
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(DEAL_HEADINGS.join(','));
    expect(lines[1]?.split(',')).toHaveLength(DEAL_HEADINGS.length);
  });

  it('writes the inputs, then the analysis from core, then the dates', () => {
    const deal = savedDeal();
    const result = analyseDeal(deal.inputs, deal.assumptions);
    const cells = linesOf(dealsCsv([deal], POINT_FORMAT))[1]?.split(',') ?? [];
    expect(cells.slice(0, 3)).toEqual(['12 Oak Street', '1500000', '150000']);
    expect(cells[DEAL_HEADINGS.indexOf('Monthly cash flow (R)')]).toBe(
      String(result.monthlyCashFlow),
    );
    expect(cells[DEAL_HEADINGS.indexOf('Gross yield (%)')]).toBe(String(result.grossYieldPercent));
    expect(cells.slice(-2)).toEqual(['2026-12-19', '2026-12-19']);
  });

  it('writes a loss with an ordinary minus sign, so a spreadsheet reads it as a number', () => {
    const deal = savedDeal({
      inputs: { ...savedDeal().inputs, monthlyRent: 5_000 },
    });
    const cells = linesOf(dealsCsv([deal], POINT_FORMAT))[1]?.split(',') ?? [];
    const value = cells[DEAL_HEADINGS.indexOf('Monthly cash flow (R)')] ?? '';
    expect(value.startsWith('-')).toBe(true);
    expect(Number(value)).toBeLessThan(0);
  });

  it('keeps a deal name that looks like a formula as text', () => {
    const lines = linesOf(dealsCsv([savedDeal({ name: '=SUM(A1:A9)' })], POINT_FORMAT));
    expect(lines[1]?.startsWith("'=SUM(A1:A9),")).toBe(true);
  });
});

describe('the properties file', () => {
  it('writes the recorded figures, then equity, loan to value, cash flow and yield', () => {
    const csv = propertiesCsv([savedProperty()], POINT_FORMAT);
    const lines = linesOf(csv);
    expect(lines[0]).toBe(PROPERTY_HEADINGS.join(','));
    expect(lines[1]).toBe(
      '14 Jacaranda Road,2000000,1200000,11000,16000,3500,800000,60,1500,9.6,2026-12-19,2026-12-19',
    );
  });

  it('writes decimals with a comma and cells with semicolons in the comma format', () => {
    const lines = linesOf(propertiesCsv([savedProperty()], COMMA_FORMAT));
    expect(lines[1]).toBe(
      '14 Jacaranda Road;2000000;1200000;11000;16000;3500;800000;60;1500;9,6;2026-12-19;2026-12-19',
    );
  });

  it('keeps a name with a comma in one cell', () => {
    const lines = linesOf(
      propertiesCsv([savedProperty({ name: 'Unit 4, Oak Court' })], POINT_FORMAT),
    );
    expect(lines[1]?.startsWith('"Unit 4, Oak Court",2000000,')).toBe(true);
  });
});

describe('naming the download', () => {
  it('uses the kind, the local date and the extension', () => {
    expect(exportFilename('deals', 'csv', new Date(2026, 11, 22))).toBe(
      'randfolio-deals-2026-12-22.csv',
    );
    expect(exportFilename('properties', 'xlsx', new Date(2027, 0, 5))).toBe(
      'randfolio-properties-2027-01-05.xlsx',
    );
  });
});

/** Opens a workbook made by the app and returns one of its parts as text. */
function partOf(book: Uint8Array, name: string): string {
  const part = unzipSync(book)[name];
  if (!part) throw new Error(`No ${name} in the workbook.`);
  return strFromU8(part);
}

describe('the Excel workbook', () => {
  it('holds the parts Excel needs', () => {
    const names = Object.keys(unzipSync(propertiesXlsx([savedProperty()]))).sort();
    expect(names).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'xl/_rels/workbook.xml.rels',
      'xl/styles.xml',
      'xl/workbook.xml',
      'xl/worksheets/sheet1.xml',
    ]);
  });

  it('names the sheet and writes the headings as text', () => {
    const book = propertiesXlsx([savedProperty()]);
    expect(partOf(book, 'xl/workbook.xml')).toContain('name="Properties"');
    const sheet = partOf(book, 'xl/worksheets/sheet1.xml');
    expect(sheet).toContain('<t xml:space="preserve">Monthly cash flow (R)</t>');
    expect(sheet).toContain('<pane ySplit="1"');
  });

  it('writes numbers as real numbers, with no apostrophe, regardless of locale', () => {
    const sheet = partOf(propertiesXlsx([savedProperty()]), 'xl/worksheets/sheet1.xml');
    expect(sheet).toContain('<c r="B2" s="2"><v>2000000</v></c>');
    expect(sheet).toContain('<c r="J2" s="3"><v>9.6</v></c>');
  });

  it('writes a loss as a negative number', () => {
    const deal = savedDeal({ inputs: { ...savedDeal().inputs, monthlyRent: 5_000 } });
    const sheet = partOf(dealsXlsx([deal]), 'xl/worksheets/sheet1.xml');
    const column = 'O'; // Monthly cash flow (R)
    expect(DEAL_HEADINGS[14]).toBe('Monthly cash flow (R)');
    expect(sheet).toMatch(new RegExp(`<c r="${column}2" s="\\d"><v>-\\d+(\\.\\d+)?</v></c>`));
  });

  it('keeps names as text and escapes the characters XML reserves', () => {
    const sheet = partOf(
      propertiesXlsx([savedProperty({ name: '=1+1 <Oak> & "Elm"' })]),
      'xl/worksheets/sheet1.xml',
    );
    expect(sheet).toContain(
      '<c r="A2" t="inlineStr"><is><t xml:space="preserve">=1+1 &lt;Oak&gt; &amp; &quot;Elm&quot;</t></is></c>',
    );
  });

  it('writes one row per record after the heading row', () => {
    const sheet = partOf(
      dealsXlsx([savedDeal(), savedDeal({ id: 'b' }), savedDeal({ id: 'c' })]),
      'xl/worksheets/sheet1.xml',
    );
    expect(sheet.match(/<row /g)).toHaveLength(4);
  });
});

describe('the export buttons', () => {
  let blobs: Blob[];
  let downloads: string[];

  beforeEach(() => {
    blobs = [];
    downloads = [];
    // jsdom has no createObjectURL; add the two methods and keep the rest of URL for the router.
    URL.createObjectURL = (blob: Blob) => {
      blobs.push(blob);
      return 'blob:randfolio-test';
    };
    URL.revokeObjectURL = () => undefined;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push(this.download);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('saves the deals on My deals as a CSV file', async () => {
    installFakeApi({ user: MEMBER, deals: [savedDeal(), savedDeal({ id: 'b', name: 'Second' })] });
    open('/deals');
    await userEvent.click(await screen.findByRole('button', { name: 'Export CSV' }));
    expect(downloads).toHaveLength(1);
    expect(downloads[0]).toMatch(/^randfolio-deals-\d{4}-\d{2}-\d{2}\.csv$/);
    const text = await readBlob(blobs[0] as Blob);
    expect(linesOf(text)).toHaveLength(3);
    expect(text).toContain('12 Oak Street');
    expect(text).toContain('Second');
  });

  it('saves the properties on My properties as a CSV file', async () => {
    installFakeApi({ user: GUEST, properties: [savedProperty()] });
    open('/properties');
    await userEvent.click(await screen.findByRole('button', { name: 'Export CSV' }));
    expect(downloads[0]).toMatch(/^randfolio-properties-\d{4}-\d{2}-\d{2}\.csv$/);
    // The format follows the machine's language, so compare with what the same call writes.
    expect(await readBlob(blobs[0] as Blob)).toBe(propertiesCsv([savedProperty()]).slice(1));
  });

  it('saves the deals on My deals as an Excel workbook', async () => {
    const deals = [savedDeal(), savedDeal({ id: 'b', name: 'Second' })];
    installFakeApi({ user: MEMBER, deals });
    open('/deals');
    await userEvent.click(await screen.findByRole('button', { name: 'Export Excel' }));
    expect(downloads[0]).toMatch(/^randfolio-deals-\d{4}-\d{2}-\d{2}\.xlsx$/);
    expect(blobs[0]?.type).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect(blobs[0]?.size).toBe(dealsXlsx(deals).length);
  });

  it('saves the properties as an Excel workbook', async () => {
    installFakeApi({ user: GUEST, properties: [savedProperty()] });
    open('/properties');
    await userEvent.click(await screen.findByRole('button', { name: 'Export Excel' }));
    expect(downloads[0]).toMatch(/^randfolio-properties-\d{4}-\d{2}-\d{2}\.xlsx$/);
  });

  it('offers no export when there is nothing to export', async () => {
    installFakeApi({ user: MEMBER, deals: [], properties: [] });
    open('/deals');
    await screen.findByText('No saved deals yet.');
    expect(screen.queryByRole('button', { name: /^Export/ })).toBeNull();
  });

  it('offers no export on an empty My properties', async () => {
    installFakeApi({ user: MEMBER, deals: [], properties: [] });
    open('/properties');
    await screen.findByText('No properties yet.');
    expect(screen.queryByRole('button', { name: /^Export/ })).toBeNull();
  });
});
