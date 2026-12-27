import React from 'react';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';

/**
 * The paper a buyer is handed: the flat's default fittings, then -- only if
 * the buyer changed something -- each change and what it costs, with the total.
 *
 * Cut into sheets of ROWS lines, the way DeliveryReportPrint does it, so the
 * company pad, the table heading and the page number come on every sheet. The
 * changes, notes and signatures ride on the last sheet when they fit there and
 * start a sheet of their own when they do not.
 */

const ROWS = 25; // the default; the screen's rows box overrides it
/** What the changes block costs in lines beyond its rows: heading, header row, total, voucher. */
const CHANGES_EXTRA = 5;

const money = (value: any) => thousandSeparator(Number(value) || 0, 2);
const qty = (value: any) => (value === null || value === undefined || value === '' ? '' : String(Number(value)));
const chunk = <T,>(rows: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
};

type Props = {
  unit: any;
  customer?: string | null;
  lines: any[];
  total: number;
  date?: string;
  vrNo?: string | null;
  notes?: string | null;
  labels: Record<string, string>;
  /** Lines per sheet; 0 = everything on one sheet and the browser breaks the pages. */
  rowsPerPage?: number;
  fontSize?: number;
};

type Sheet = { defaults: { line: any; sl: number }[]; changes: any[]; changesStart: boolean; last: boolean };

const UnitFittingsPrint = React.forwardRef<HTMLDivElement, Props>(({ unit, customer, lines, total, date, vrNo, notes, labels, rowsPerPage = ROWS, fontSize = 11 }, ref) => {
  const rows = rowsPerPage > 0 ? rowsPerPage : Math.max(lines.length, 1) + 1000;
  const cell = 'border border-gray-700 px-1.5 py-0.5';
  const changed = lines.filter((l) => Number(l.charge) > 0 || l.new_product_id || (l.new_qty !== null && l.new_qty !== undefined && l.new_qty !== ''));
  const rateOf = (l: any) => (l.new_rate === '' || l.new_rate == null ? l.rate : l.new_rate);
  const qtyOf = (l: any) => (l.new_qty === '' || l.new_qty == null ? l.qty : l.new_qty);
  // What did not change prints as "-", so the eye goes to what did.
  const sameQty = (l: any) => Number(qtyOf(l)) === Number(l.qty);
  const sameRate = (l: any) => Number(rateOf(l)) === Number(l.rate);

  // ---- the sheets
  // Only what the unit was given: an extra item has no default quantity and
  // belongs to the buyer's change list below, not to this table.
  const defaults = lines.filter((l) => Number(l.qty) > 0);
  const sheets: Sheet[] = chunk(defaults.map((line, i) => ({ line, sl: i + 1 })), rows).map((defaults) => ({
    defaults, changes: [], changesStart: false, last: false,
  }));
  if (!sheets.length) sheets.push({ defaults: [], changes: [], changesStart: false, last: false });
  if (changed.length) {
    const tail = sheets[sheets.length - 1];
    const room = rows - tail.defaults.length - CHANGES_EXTRA;
    const first = room > 0 ? changed.slice(0, room) : [];
    if (first.length) {
      tail.changes = first;
      tail.changesStart = true;
    }
    chunk(changed.slice(first.length), Math.max(rows - CHANGES_EXTRA, 1)).forEach((rows, i) => {
      sheets.push({ defaults: [], changes: rows, changesStart: !first.length && i === 0, last: false });
    });
  }
  sheets[sheets.length - 1].last = true;

  const changeHead = (
    <thead className="bg-gray-100">
      <tr>
        <th className={`${cell} text-left`}>{labels.item}</th>
        <th className={`${cell} text-right`}>{labels.rate}</th>
        <th className={`${cell} text-right`}>{labels.lineTotal}</th>
        <th className={`${cell} text-left`}>{labels.taken}</th>
        <th className={`${cell} text-right`}>{labels.qty}</th>
        <th className={`${cell} text-right`}>{labels.newRate}</th>
        <th className={`${cell} text-right`}>{labels.lineTotal}</th>
        <th className={`${cell} text-right`}>{labels.charge}</th>
      </tr>
    </thead>
  );

  return (
    <div ref={ref} className="p-6 text-gray-900 print-root" style={{ fontSize }}>
      <PrintStyles />
      {sheets.map((sheet, page) => (
        <div key={page} className="print-page">
          <PadPrinting />

          <div className="mb-3 mt-6 text-center">
            <h1 className="text-lg font-bold">{labels.printTitle}</h1>
          </div>
          {page === 0 ? (
            <div className="mb-3 grid grid-cols-2 gap-x-6 gap-y-0.5">
              <div><span className="font-semibold">{labels.project}:</span> {unit?.project || '-'}</div>
              <div><span className="font-semibold">{labels.building}:</span> {unit?.building || '-'}</div>
              <div><span className="font-semibold">{labels.unit}:</span> {unit?.unit_no} {unit?.floor ? `(${unit.floor})` : ''}</div>
              <div><span className="font-semibold">{labels.size}:</span> {unit?.size_sqft ? `${Number(unit.size_sqft)} sft` : '-'}</div>
              <div><span className="font-semibold">{labels.customer}:</span> {customer || '-'}</div>
              {date ? <div><span className="font-semibold">{labels.date}:</span> {date}</div> : null}
            </div>
          ) : (
            <div className="mb-3 text-center">{unit?.unit_no} {unit?.floor ? `(${unit.floor})` : ''} — {customer || '-'}</div>
          )}

          {sheet.defaults.length > 0 && (
            <>
              {page === 0 && <h2 className="mb-1 font-semibold">{labels.defaultHeading}</h2>}
              <table className="w-full border-collapse">
                <thead className="bg-gray-100">
                  <tr>
                    <th className={`${cell} w-[1%] whitespace-nowrap text-center`}>{labels.slNo}</th>
                    <th className={`${cell} text-left`}>{labels.item}</th>
                    <th className={`${cell} text-right`}>{labels.qty}</th>
                  </tr>
                </thead>
                <tbody>
                  {sheet.defaults.map(({ line: l, sl }) => (
                    <tr key={sl}>
                      <td className={`${cell} w-[1%] whitespace-nowrap text-center`}>{sl}</td>
                      <td className={cell}>{l.product_name}{l.brands ? ` (${l.brands})` : ''}</td>
                      <td className={`${cell} text-right`}>{qty(l.qty)} {l.unit_name || ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          {sheet.changes.length > 0 && (
            <>
              {/* Clear air above it, on its own sheet as well, so the change list reads as a section of its own. */}
              {sheet.changesStart && (
                <h2 className="mb-2 font-semibold" style={{ marginTop: sheet.defaults.length ? 34 : 19 }}>
                  {labels.changesHeading}
                </h2>
              )}
              <table className="w-full border-collapse">
                {changeHead}
                <tbody>
                  {sheet.changes.map((l, i) => (
                    <tr key={i}>
                      <td className={cell}>
                        {l.product_name}
                        {Number(l.qty) > 0 ? ` — ${qty(l.qty)} ${l.unit_name || ''}` : ''}
                      </td>
                      <td className={`${cell} text-right`}>{money(l.rate)}</td>
                      <td className={`${cell} text-right`}>{money((Number(l.qty) || 0) * (Number(l.rate) || 0))}</td>
                      <td className={cell}>{l.new_product_name || l.product_name}{l.new_brands ? ` (${l.new_brands})` : ''}</td>
                      <td className={`${cell} text-right`}>{sameQty(l) ? '-' : `${qty(qtyOf(l))} ${l.new_unit_name || l.unit_name || ''}`}</td>
                      <td className={`${cell} text-right`}>{sameRate(l) ? '-' : money(rateOf(l))}</td>
                      <td className={`${cell} text-right`}>{money((Number(rateOf(l)) || 0) * (Number(qtyOf(l)) || 0))}</td>
                      <td className={`${cell} text-right`}>{money(l.charge)}</td>
                    </tr>
                  ))}
                  {sheet.last && (
                    <tr className="font-semibold">
                      <td className={`${cell} text-right`} colSpan={7}>{labels.total}</td>
                      <td className={`${cell} text-right`}>{money(total)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
              {sheet.last && vrNo ? <div className="mt-2 text-xs">{labels.voucher}: {vrNo}</div> : null}
            </>
          )}

          {sheet.last && (
            <>
              {notes?.trim() ? (
                <div className="mt-3 whitespace-pre-line"><span className="font-semibold">{labels.notes}:</span> {notes.trim()}</div>
              ) : null}
              <div className="mt-16 flex justify-between">
                <div className="border-t border-gray-700 px-6 pt-1">{labels.buyerSign}</div>
                <div className="border-t border-gray-700 px-6 pt-1">{labels.companySign}</div>
              </div>
            </>
          )}

          <PrintFooter fixed={sheets.length === 1} page={page + 1} total={sheets.length} fontSize={fontSize} />
          {!sheet.last && <div className="page-break" />}
        </div>
      ))}
    </div>
  );
});

UnitFittingsPrint.displayName = 'UnitFittingsPrint';

export default UnitFittingsPrint;
