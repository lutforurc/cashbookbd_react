import React from 'react';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';

/**
 * The paper a customer is handed for a template ("1290 sft type"): the items
 * the company gives with that size, how many of each, at what rate, and what
 * the list is worth. Cut into sheets of ROWS lines so the pad, the heading and
 * the page number come on every sheet.
 */

const ROWS = 30;

const money = (value: any) => thousandSeparator(Number(value) || 0, 2);
const qty = (value: any) => (value === null || value === undefined || value === '' ? '' : String(Number(value)));
const chunk = <T,>(rows: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
};

type Props = {
  template: any;
  labels: Record<string, string>;
  rowsPerPage?: number;
  fontSize?: number;
};

const FittingTemplatePrint = React.forwardRef<HTMLDivElement, Props>(
  ({ template, labels, rowsPerPage = ROWS, fontSize = 11 }, ref) => {
    const lines: any[] = Array.isArray(template?.lines) ? template.lines : [];
    const rows = rowsPerPage > 0 ? rowsPerPage : Math.max(lines.length, 1);
    const pages = chunk(lines, rows);
    if (!pages.length) pages.push([]);
    const total = lines.reduce((sum, l) => sum + (Number(l.qty) || 0) * (Number(l.rate) || 0), 0);
    const cell = 'border border-gray-700 px-1.5 py-0.5';

    return (
      <div ref={ref} className="p-6 text-gray-900 print-root" style={{ fontSize }}>
        <PrintStyles />
        {pages.map((pageLines, page) => (
          <div key={page} className="print-page">
            <PadPrinting />

            <div className="mb-2 mt-6 text-center">
              <h1 className="text-lg font-bold">{labels.printTitle}</h1>
              {template?.name ? <div className="text-base font-semibold">{template.name}</div> : null}
            </div>

            {page === 0 && template?.notes?.trim() ? (
              <div className="mb-2 whitespace-pre-line">
                <span className="font-semibold">{labels.notes}:</span> {String(template.notes).trim()}
              </div>
            ) : null}
            {page > 0 && template?.name ? (
              <div className="mb-2 text-center">{template.name}</div>
            ) : null}

            <table className="w-full border-collapse">
              <thead className="bg-gray-100">
                <tr>
                  <th className={`${cell} w-[1%] whitespace-nowrap text-center`}>{labels.slNo}</th>
                  <th className={`${cell} text-left`}>{labels.itemName}</th>
                  <th className={`${cell} text-left`}>{labels.brands}</th>
                  <th className={`${cell} text-right`}>{labels.qty}</th>
                  <th className={`${cell} text-right`}>{labels.rate}</th>
                  <th className={`${cell} text-right`}>{labels.amount}</th>
                </tr>
              </thead>
              <tbody>
                {pageLines.map((l: any, index: number) => (
                  <tr key={index}>
                    <td className={`${cell} w-[1%] whitespace-nowrap text-center`}>{page * rows + index + 1}</td>
                    <td className={cell}>{l.product_name}</td>
                    <td className={cell}>{l.brands || '-'}</td>
                    <td className={`${cell} text-right`}>
                      {qty(l.qty)} {l.unit_name || ''}
                    </td>
                    <td className={`${cell} text-right`}>{money(l.rate)}</td>
                    <td className={`${cell} text-right`}>{money((Number(l.qty) || 0) * (Number(l.rate) || 0))}</td>
                  </tr>
                ))}
                {page === pages.length - 1 ? (
                  <tr className="font-semibold">
                    <td className={`${cell} text-right`} colSpan={5}>
                      {labels.total}
                    </td>
                    <td className={`${cell} text-right`}>{money(total)}</td>
                  </tr>
                ) : null}
              </tbody>
            </table>

            {page === pages.length - 1 ? (
              <div className="mt-16 flex justify-between">
                <div className="border-t border-gray-700 px-6 pt-1">{labels.customerSign}</div>
                <div className="border-t border-gray-700 px-6 pt-1">{labels.companySign}</div>
              </div>
            ) : null}

            <PrintFooter fixed={pages.length === 1} page={page + 1} total={pages.length} fontSize={fontSize} />
            {page !== pages.length - 1 ? <div className="page-break" /> : null}
          </div>
        ))}
      </div>
    );
  },
);

FittingTemplatePrint.displayName = 'FittingTemplatePrint';

export default FittingTemplatePrint;
