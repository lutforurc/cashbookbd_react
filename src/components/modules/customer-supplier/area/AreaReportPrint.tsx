import React from 'react';
import { useTranslation } from 'react-i18next';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';

type Align = 'left' | 'center' | 'right';
const SERIAL = ' w-[1%] whitespace-nowrap';

export type PrintCell = { value: React.ReactNode; align?: Align; span?: number };

type Props = {
  title: string;
  /** The report's period line (As of / From–To / Month); empty prints nothing. */
  periodLine?: string;
  head: PrintCell[];
  rows: PrintCell[][];
  /** Printed under the last page only. */
  totals?: PrintCell[];
  rowsPerPage?: number; // 0 = all rows on one page
  fontSize?: number;
};

const ALIGN: Record<Align, string> = { left: 'text-left', center: 'text-center', right: 'text-right' };

const chunkRows = <T,>(data: T[], size: number): T[][] => {
  if (size <= 0) return [data];
  const out: T[][] = [];
  for (let i = 0; i < data.length; i += size) out.push(data.slice(i, i + size));
  return out.length ? out : [[]];
};

// Same page model as CashBookPrint: one block per sheet, header repeated, footer on each.
const AreaReportPrint = React.forwardRef<HTMLDivElement, Props>(
  ({ title, periodLine, head, rows, totals, rowsPerPage = 0, fontSize }, ref) => {
    // The serial column, headed "#", is only as wide as its numbers.
    const serialAt = head.findIndex((c) => c.value === '#');
    const { t } = useTranslation();
    const pages = chunkRows(Array.isArray(rows) ? rows : [], rowsPerPage);
    const fs = Number.isFinite(fontSize) ? fontSize! : 10;
    const cls = (c: PrintCell) => `border border-gray-900 px-2 py-1 ${ALIGN[c.align ?? 'left']}`;

    return (
      <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
        <PrintStyles />
        {pages.map((pageRows, pIdx) => {
          const last = pIdx === pages.length - 1;
          return (
            <div key={pIdx} className="print-page">
              <PadPrinting />
              <div className="mb-2">
                <h1 className="text-2xl font-bold text-center">{title}</h1>
                {periodLine ? <div className="mt-1 text-center text-xs">{periodLine}</div> : null}
              </div>
              <div className="w-full overflow-hidden">
                <table className="w-full border-collapse">
                  <thead className="bg-gray-100">
                    <tr>
                      {head.map((c, i) => (
                        <th key={i} style={{ fontSize: fs }} className={`${cls(c)} py-2${i === serialAt ? SERIAL : ''}`}>{c.value}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.length ? pageRows.map((r, idx) => (
                      <tr key={idx} className="avoid-break align-top">
                        {r.map((c, i) => (
                          <td key={i} colSpan={c.span} style={{ fontSize: fs }} className={`${cls(c)}${i === serialAt && !c.span ? SERIAL : ''}`}>{c.value}</td>
                        ))}
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan={head.length} className="border border-gray-900 px-3 py-6 text-center text-gray-500">
                          {t('uiLabel.No data found')}
                        </td>
                      </tr>
                    )}
                    {last && totals && pageRows.length ? (
                      <tr className="font-bold">
                        {totals.map((c, i) => (
                          <td key={i} colSpan={c.span} style={{ fontSize: fs }} className={`${cls(c)}${i === serialAt && !c.span ? SERIAL : ''}`}>{c.value}</td>
                        ))}
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
              <PrintFooter fixed={pages.length === 1} page={pIdx + 1} total={pages.length} fontSize={fs} />
              {!last && <div className="page-break" />}
            </div>
          );
        })}
      </div>
    );
  },
);

AreaReportPrint.displayName = 'AreaReportPrint';
export default AreaReportPrint;

const labelClass = 'mb-1 block text-sm font-medium text-[rgb(var(--c-text))]';

/** Cash Book's Rows + Font boxes, same validation: a blank or bad entry falls back to 10. */
export const PrintSizeInputs = ({ perPage, setPerPage, fontSize, setFontSize }: {
  perPage: number; setPerPage: (n: number) => void; fontSize: number; setFontSize: (n: number) => void;
}) => {
  const { t } = useTranslation();
  const read = (e: React.ChangeEvent<HTMLInputElement>, set: (n: number) => void) => {
    const value = parseInt(e.target.value, 10);
    set(isNaN(value) ? 10 : value);
  };
  return (
    <>
      <div className="w-20">
        <label htmlFor="perPage" className={labelClass}>{t('uiLabel.Rows')}</label>
        <PrintRowsInput id="perPage" name="perPage" label="" value={perPage.toString()} onChange={(e: React.ChangeEvent<HTMLInputElement>) => read(e, setPerPage)} type="text" className="font-medium text-sm w-full! text-center" />
      </div>
      <div className="w-20">
        <label htmlFor="fontSize" className={labelClass}>{t('uiLabel.Font')}</label>
        <PrintFontInput id="fontSize" name="fontSize" label="" value={fontSize.toString()} onChange={(e: React.ChangeEvent<HTMLInputElement>) => read(e, setFontSize)} type="text" className="font-medium text-sm w-full! text-center" />
      </div>
    </>
  );
};
