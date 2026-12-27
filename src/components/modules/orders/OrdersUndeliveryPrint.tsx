import { formatAppDate } from '../../utils/utils-functions/appDate';
import React from 'react';
import { useTranslation } from 'react-i18next';
import PadPrinting from '../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../utils/utils-functions/PrintStyles';
import type { UndeliveredGroup } from './OrdersUndelivery';
import { undeliveryTotals } from './undeliveryTotals';

type Props = {
  groups: UndeliveredGroup[];
  title?: string;
  searchText?: string;
  startDate?: string;
  endDate?: string;
  onlyUndelivered?: boolean;
  rowsPerPage?: number;
  fontSize?: number;
};

const toNumber = (value: any) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatQty = (value: any) => {
  const numeric = toNumber(value);
  return numeric === 0
    ? '-'
    : numeric.toLocaleString('en-IN', { maximumFractionDigits: 2 });
};

const formatMoney = (value: any) => {
  const numeric = toNumber(value);
  return numeric === 0
    ? '-'
    : numeric.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
};

/** The filter sends YYYY-MM-DD; the sheet reads dates DD/MM/YYYY. */
const formatDate = (value?: string) => {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? ''));
  return parts ? `${parts[3]}/${parts[2]}/${parts[1]}` : value || '';
};

/**
 * How many table rows an order's block takes: one per line, plus its own Total
 * row. A single-product block prints no Total row -- see the screen for the
 * same rule -- so it costs one row.
 */
const blockRowCount = (group: UndeliveredGroup) =>
  group.lines.length + (group.lines.length > 1 ? 1 : 0);

/**
 * Cuts the blocks into sheets without ever splitting one. A block is kept whole
 * as a page's unit because its order number, party and Total row are written
 * once down the side and cannot be repeated on the next sheet without the
 * reader mistaking the block for two.
 */
const paginate = (groups: UndeliveredGroup[], size: number): UndeliveredGroup[][] => {
  if (size <= 0) return [groups];

  const pages: UndeliveredGroup[][] = [];
  let current: UndeliveredGroup[] = [];
  let count = 0;

  groups.forEach((group) => {
    const cost = blockRowCount(group);
    if (current.length && count + cost > size) {
      pages.push(current);
      current = [];
      count = 0;
    }
    current.push(group);
    count += cost;
  });

  if (current.length) pages.push(current);
  return pages.length ? pages : [[]];
};

/**
 * The Pending Deliveries Report on paper: one block per order, its number, date
 * and party merged down the side, a row per product line, and the block's Total
 * row where it has more than one line. The In Total row, and the DO Total / PO
 * Total rows that split it, close the last sheet.
 */
const OrdersUndeliveryPrint = React.forwardRef<HTMLDivElement, Props>(
  (
    {
      groups,
      title = 'Pending Deliveries Report',
      searchText,
      startDate,
      endDate,
      onlyUndelivered = true,
      rowsPerPage = 0,
      fontSize = 10,
    },
    ref,
  ) => {
    const groupsArr = Array.isArray(groups) ? groups : [];
    const pages = paginate(groupsArr, rowsPerPage);
    const fs = Number.isFinite(fontSize) ? fontSize : 10;

    const { t } = useTranslation('common');
    const { all: totals, rows: kindTotals } = undeliveryTotals(groupsArr);

    const th = 'border border-gray-900 px-2 py-1';
    const td = 'border border-gray-900 px-2 py-1';

    return (
      <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
        <PrintStyles orientation="landscape" />

        {pages.map((pageGroups, pIdx) => {
          const isLast = pIdx === pages.length - 1;

          return (
            <div key={pIdx} className="print-page">
              <PadPrinting />

              <div className="mb-2">
                <h1 className="text-2xl font-bold text-center">{title}</h1>
                <div className="mt-1 text-xs">
                  <span className="font-semibold">{t('invoiceUi2.reportDate')}:</span>{' '}
                  {startDate || endDate
                    ? `${formatDate(startDate) || '-'} to ${formatDate(endDate) || '-'}`
                    : 'All dates'}
                  {searchText ? <span className="ml-3">{t('uiLabel.Search')}: {searchText}</span> : null}
                  <span className="ml-3">
                    {onlyUndelivered ? 'Pending only' : 'All lines'}
                  </span>
                </div>
              </div>

              <div className="w-full overflow-hidden">
                <table className="w-full table-fixed border-collapse">
                  <colgroup>
                    <col style={{ width: '2.5rem' }} />
                    <col style={{ width: '12%' }} />
                    <col style={{ width: '14%' }} />
                    <col style={{ width: '23%' }} />
                    <col style={{ width: '9%' }} />
                    <col style={{ width: '10%' }} />
                    <col style={{ width: '9%' }} />
                    <col style={{ width: '8%' }} />
                    <col style={{ width: '10%' }} />
                  </colgroup>

                  <thead className="bg-gray-100">
                    <tr>
                      <th style={{ fontSize: fs }} className={`${th} whitespace-nowrap text-center`}>#</th>
                      <th style={{ fontSize: fs }} className={th}>
                        <span className="block">{t('invoiceUi2.orderNoDot').toUpperCase()}</span>
                        <span className="block">{t('uiLabel.Order Date').toUpperCase()}</span>
                      </th>
                      <th style={{ fontSize: fs }} className={`${th} text-left`}>{t('uiLabel.Order For').toUpperCase()}</th>
                      <th style={{ fontSize: fs }} className={`${th} text-left`}>{t('uiLabel.Product').toUpperCase()}</th>
                      <th style={{ fontSize: fs }} className={`${th} text-right`}>{t('uiLabel.Order Qty').toUpperCase()}</th>
                      <th style={{ fontSize: fs }} className={`${th} text-right`}>{t('trxUi.deliveredQty').toUpperCase()}</th>
                      <th style={{ fontSize: fs }} className={`${th} text-right`}>{t('uiLabel.Remaining Qty').toUpperCase()}</th>
                      <th style={{ fontSize: fs }} className={`${th} text-right`}>{t('uiLabel.RATE')}</th>
                      <th style={{ fontSize: fs }} className={`${th} text-right`}>{t('uiLabel.Remaining Amount').toUpperCase()}</th>
                    </tr>
                  </thead>

                  {pageGroups.length ? (
                    pageGroups.map((group, groupIndex) => {
                      // A single-product block prints no Total row: it would say
                      // nothing the one line above has not already said.
                      const hasTotalRow = group.lines.length > 1;
                      const identitySpan = group.lines.length + (hasTotalRow ? 1 : 0);

                      return (
                        <tbody key={group.key} className="avoid-break">
                          {group.lines.map((line, lineIndex) => (
                            <tr key={line.key} className="align-top">
                              {lineIndex === 0 ? (
                                <>
                                  <td
                                    rowSpan={identitySpan}
                                    style={{ fontSize: fs }}
                                    className={`${td} whitespace-nowrap text-center align-middle`}
                                  >
                                    {groupIndex + 1}
                                  </td>
                                  <td
                                    rowSpan={identitySpan}
                                    style={{ fontSize: fs }}
                                    className={`${td} text-center align-middle`}
                                  >
                                    <span className="block font-medium">{group.order_number}</span>
                                    <span className="block">{formatAppDate(group.order_date) || group.order_date}</span>
                                  </td>
                                  <td
                                    rowSpan={identitySpan}
                                    style={{ fontSize: fs }}
                                    className={`${td} align-middle wrap-break-word`}
                                  >
                                    {group.order_for}
                                  </td>
                                </>
                              ) : null}
                              <td style={{ fontSize: fs }} className={`${td} text-left align-middle wrap-break-word`}>
                                {group.lines.length > 1 ? (
                                  <span className="mr-1 text-gray-500">{lineIndex + 1}</span>
                                ) : null}
                                {line.product_name}
                              </td>
                              <td style={{ fontSize: fs }} className={`${td} text-right`}>
                                {formatQty(line.order_qty)}
                              </td>
                              <td style={{ fontSize: fs }} className={`${td} text-right`}>
                                {formatQty(line.delivered_qty)}
                              </td>
                              <td style={{ fontSize: fs }} className={`${td} text-right font-semibold`}>
                                {formatQty(line.remaining_qty)}
                              </td>
                              <td style={{ fontSize: fs }} className={`${td} text-right`}>
                                {formatMoney(line.order_rate)}
                              </td>
                              <td style={{ fontSize: fs }} className={`${td} text-right font-semibold`}>
                                {formatMoney(line.remaining_amount)}
                              </td>
                            </tr>
                          ))}

                          {hasTotalRow ? (
                            <tr className="font-semibold">
                              <td style={{ fontSize: fs }} className={`${td} text-right`}>
                               {t('uiLabel.Total')}:
                              </td>
                              <td style={{ fontSize: fs }} className={`${td} text-right`}>
                                {formatQty(group.order_qty)}
                              </td>
                              <td style={{ fontSize: fs }} className={`${td} text-right`}>
                                {formatQty(group.delivered_qty)}
                              </td>
                              <td style={{ fontSize: fs }} className={`${td} text-right`}>
                                {formatQty(group.remaining_qty)}
                              </td>
                              <td style={{ fontSize: fs }} className={td} />
                              <td style={{ fontSize: fs }} className={`${td} text-right`}>
                                {formatMoney(group.remaining_amount)}
                              </td>
                            </tr>
                          ) : null}
                        </tbody>
                      );
                    })
                  ) : (
                    <tbody>
                      <tr>
                        <td
                          colSpan={9}
                          style={{ fontSize: fs }}
                          className="border border-gray-900 px-3 py-6 text-center text-gray-500"
                        >
                         {t('uiLabel.No order line matched these filters.')}
                        </td>
                      </tr>
                    </tbody>
                  )}

                  {/* A plain tbody, not a tfoot: the browser repeats a tfoot at
                      the foot of every printed page, and these totals belong
                      once, on the last sheet only. */}
                  {isLast && groupsArr.length > 0 ? (
                    <tbody className="avoid-break">
                      <tr className="font-semibold">
                        <td style={{ fontSize: fs }} colSpan={4} className={`${td} text-right`}>
                          {t('uiLabel.In Total')}
                        </td>
                        <td style={{ fontSize: fs }} className={`${td} text-right`}>
                          {formatQty(totals.orderQty)}
                        </td>
                        <td style={{ fontSize: fs }} className={`${td} text-right`}>
                          {formatQty(totals.deliveredQty)}
                        </td>
                        <td style={{ fontSize: fs }} className={`${td} text-right`}>
                          {formatQty(totals.remainingQty)}
                        </td>
                        <td style={{ fontSize: fs }} className={td} />
                        <td style={{ fontSize: fs }} className={`${td} text-right`}>
                          {formatMoney(totals.remainingAmount)}
                        </td>
                      </tr>
                      {kindTotals.map((row) => (
                        <tr key={row.key} className="font-semibold">
                          <td style={{ fontSize: fs }} colSpan={4} className={`${td} text-right`}>
                            {t(row.label)}
                          </td>
                          <td style={{ fontSize: fs }} className={`${td} text-right`}>
                            {formatQty(row.totals.orderQty)}
                          </td>
                          <td style={{ fontSize: fs }} className={`${td} text-right`}>
                            {formatQty(row.totals.deliveredQty)}
                          </td>
                          <td style={{ fontSize: fs }} className={`${td} text-right`}>
                            {formatQty(row.totals.remainingQty)}
                          </td>
                          <td style={{ fontSize: fs }} className={td} />
                          <td style={{ fontSize: fs }} className={`${td} text-right`}>
                            {formatMoney(row.totals.remainingAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  ) : null}
                </table>
              </div>

              <PrintFooter fixed={pages.length === 1} page={pIdx + 1} total={pages.length} fontSize={fs} />

              {!isLast ? <div className="page-break" /> : null}
            </div>
          );
        })}
      </div>
    );
  },
);

OrdersUndeliveryPrint.displayName = 'OrdersUndeliveryPrint';
export default OrdersUndeliveryPrint;
