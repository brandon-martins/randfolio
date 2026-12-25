import { Download, FileSpreadsheet } from 'lucide-react';
import { Button } from './Button';

/** The properties of the export buttons. */
export interface ExportButtonsProps {
  /** Called when the person asks for a CSV file; it should start the download. */
  onExportCsv: () => void;
  /** Called when the person asks for an Excel workbook; it should start the download. */
  onExportExcel: () => void;
}

/** Two secondary buttons that save a list as an Excel workbook or as a CSV file. */
export function ExportButtons({ onExportCsv, onExportExcel }: ExportButtonsProps) {
  return (
    <div className="flex flex-wrap gap-3 print:hidden">
      <Button variant="secondary" onClick={onExportExcel}>
        <FileSpreadsheet size={16} />
        Export Excel
      </Button>
      <Button variant="secondary" onClick={onExportCsv}>
        <Download size={16} />
        Export CSV
      </Button>
    </div>
  );
}
