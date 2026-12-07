import React from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

import PadPrinting from '../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../utils/utils-functions/PrintStyles';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';

/**
 * The Schedule of Fixed Assets, on paper.
 *
 * ⚠️ THIS IS THE NOTE THAT GOES WITH THE ACCOUNTS, so it is laid out the way an
 * auditor reads one: cost across the top half, depreciation across the bottom,
 * and the difference at the right-hand end. Read left to right, each half says
 * "what we had, what came, what went, what we have".
 *
 * ⚠️ It prints what the screen was showing — the same figures, from the same
 * answer. Nothing is recomputed here: a printed page that disagreed with the
 * screen it was printed from would be the worst of both.
 */

type Row = {
  category: string;
  rate: number | null;
  assets: number;
  opening_cost: number;
  additions: number;
  disposals_cost: number;
  closing_cost: number;
  opening_dep: number;
  charge: number;
  disposals_dep: number;
  closing_dep: number;
  opening_wdv: number;
  closing_wdv: number;
};

type Props = {
  branchName?: string;
  yearStart: string;
  yearEnd: string;
  rows: Row[];
  total: Row;
  charged: boolean;
};

/**
 * "1 July" / "30 June" from a date, for a column head. The year's own days,
 * read from the answer, because a company on a January year opens on the 1st
 * of January and a heading that said July would be a heading about somebody
 * else's books.
 */
const dayMonth = (t: TFunction, value?: string | null, fallback = ''): string => {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  if (!parts) return fallback;

  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  return `${Number(parts[3])} ${t(`uiLabel.${months[Number(parts[2]) - 1]}`)}`;
};

const onTheDay = (value?: string | null): string => {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');

  return parts ? `${parts[3]}/${parts[2]}/${parts[1]}` : '';
};

const AssetSchedulePrint = React.forwardRef<HTMLDivElement, Props>(
  ({ branchName, yearStart, yearEnd, rows, total, charged }, ref) => {
    const { t } = useTranslation();
    const july = `1 ${t('uiLabel.July')}`;
    const june = `30 ${t('uiLabel.June')}`;

    return (
    <div ref={ref} className="print-container hidden print:block">
      <PrintStyles />

      <div className="print-page">
        <PadPrinting />

        <div className="mb-4 text-xs">
          <h1 className="mt-3 text-center text-lg font-bold">{t('stockUi.assetSchedule.docTitle')}</h1>
          <div className="mt-1 text-center">
            {t('stockUi.assetSchedule.forYearRange', { from: onTheDay(yearStart), to: onTheDay(yearEnd) })}
            {branchName ? ` · ${branchName}` : ''}
          </div>

          {/* ⚠️ Said on the paper, not left to be worked out. A schedule whose
              year has not been charged yet shows no depreciation for it, and a
              reader who is not told that reads it as a year in which nothing
              wore out. */}
          {!charged ? (
            <div className="mt-1 text-center font-semibold">
              {t('stockUi.assetSchedule.printNotCharged')}
            </div>
          ) : null}
        </div>

        <table className="w-full border-collapse text-[10px]">
          <thead>
            <tr>
              <th className="border border-gray-800 px-1 py-1 text-left" rowSpan={2}>
                {t('stockUi.assetSchedule.colClass')}
              </th>
              <th className="border border-gray-800 px-1 py-1 text-right" rowSpan={2}>
                {t('uiLabel.Rate')}
              </th>
              <th className="border border-gray-800 px-1 py-1 text-center" colSpan={4}>
                {t('uiLabel.Cost')}
              </th>
              <th className="border border-gray-800 px-1 py-1 text-center" colSpan={4}>
                {t('uiLabel.Depreciation')}
              </th>
              <th className="border border-gray-800 px-1 py-1 text-right" rowSpan={2}>
                {t('stockUi.assetSchedule.writtenDown')}
              </th>
            </tr>
            <tr>
              <th className="border border-gray-800 px-1 py-1 text-right">{t('stockUi.assetSchedule.atDay', { day: dayMonth(t, yearStart, july) })}</th>
              <th className="border border-gray-800 px-1 py-1 text-right">{t('uiLabel.Additions')}</th>
              <th className="border border-gray-800 px-1 py-1 text-right">{t('uiLabel.Disposals')}</th>
              <th className="border border-gray-800 px-1 py-1 text-right">{t('stockUi.assetSchedule.atDay', { day: dayMonth(t, yearEnd, june) })}</th>
              <th className="border border-gray-800 px-1 py-1 text-right">{t('stockUi.assetSchedule.atDay', { day: dayMonth(t, yearStart, july) })}</th>
              <th className="border border-gray-800 px-1 py-1 text-right">{t('stockUi.assetSchedule.forTheYear')}</th>
              <th className="border border-gray-800 px-1 py-1 text-right">{t('stockUi.assetSchedule.onDisposals')}</th>
              <th className="border border-gray-800 px-1 py-1 text-right">{t('stockUi.assetSchedule.atDay', { day: dayMonth(t, yearEnd, june) })}</th>
            </tr>
          </thead>

          <tbody>
            {rows.map((row) => (
              <tr key={row.category} className="avoid-break">
                <td className="border border-gray-800 px-1 py-0.5 align-middle">{row.category}</td>
                <td className="border border-gray-800 px-1 py-0.5 text-right align-middle">
                  {row.rate === null ? '' : `${Number(row.rate)}%`}
                </td>
                <td className="border border-gray-800 px-1 py-0.5 text-right align-middle">
                  {thousandSeparator(row.opening_cost)}
                </td>
                <td className="border border-gray-800 px-1 py-0.5 text-right align-middle">
                  {thousandSeparator(row.additions)}
                </td>
                <td className="border border-gray-800 px-1 py-0.5 text-right align-middle">
                  {thousandSeparator(row.disposals_cost)}
                </td>
                <td className="border border-gray-800 px-1 py-0.5 text-right align-middle">
                  {thousandSeparator(row.closing_cost)}
                </td>
                <td className="border border-gray-800 px-1 py-0.5 text-right align-middle">
                  {thousandSeparator(row.opening_dep)}
                </td>
                <td className="border border-gray-800 px-1 py-0.5 text-right align-middle">
                  {thousandSeparator(row.charge)}
                </td>
                <td className="border border-gray-800 px-1 py-0.5 text-right align-middle">
                  {thousandSeparator(row.disposals_dep)}
                </td>
                <td className="border border-gray-800 px-1 py-0.5 text-right align-middle">
                  {thousandSeparator(row.closing_dep)}
                </td>
                <td className="border border-gray-800 px-1 py-0.5 text-right align-middle font-semibold">
                  {thousandSeparator(row.closing_wdv)}
                </td>
              </tr>
            ))}

            <tr className="avoid-break font-bold">
              <td className="border border-gray-800 px-1 py-1 align-middle">{t('uiLabel.Total')}</td>
              <td className="border border-gray-800 px-1 py-1 align-middle" />
              <td className="border border-gray-800 px-1 py-1 text-right align-middle">
                {thousandSeparator(total.opening_cost)}
              </td>
              <td className="border border-gray-800 px-1 py-1 text-right align-middle">
                {thousandSeparator(total.additions)}
              </td>
              <td className="border border-gray-800 px-1 py-1 text-right align-middle">
                {thousandSeparator(total.disposals_cost)}
              </td>
              <td className="border border-gray-800 px-1 py-1 text-right align-middle">
                {thousandSeparator(total.closing_cost)}
              </td>
              <td className="border border-gray-800 px-1 py-1 text-right align-middle">
                {thousandSeparator(total.opening_dep)}
              </td>
              <td className="border border-gray-800 px-1 py-1 text-right align-middle">
                {thousandSeparator(total.charge)}
              </td>
              <td className="border border-gray-800 px-1 py-1 text-right align-middle">
                {thousandSeparator(total.disposals_dep)}
              </td>
              <td className="border border-gray-800 px-1 py-1 text-right align-middle">
                {thousandSeparator(total.closing_dep)}
              </td>
              <td className="border border-gray-800 px-1 py-1 text-right align-middle">
                {thousandSeparator(total.closing_wdv)}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Pinned to every sheet: the page breaks here are the browser's, so a
            footer in the flow prints only on the last one. See PrintFooter. */}
        <PrintFooter fixed />
      </div>
    </div>
    );
  },
);

AssetSchedulePrint.displayName = 'AssetSchedulePrint';

export default AssetSchedulePrint;
