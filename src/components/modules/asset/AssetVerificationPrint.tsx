import React from 'react';
import { useTranslation } from 'react-i18next';

import PadPrinting from '../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../utils/utils-functions/PrintStyles';

/**
 * The count, on paper — twice over, and for two different readers.
 *
 * ⚠️ IT IS BOTH THE SHEET TO WALK ROUND WITH AND THE RECORD OF WHAT WAS FOUND.
 * Printed before the count it is a list with empty boxes; printed after, the
 * boxes are filled. One page rather than two, because a store room with no
 * signal is exactly where somebody needs the paper, and a form that has to be
 * printed from a different screen than the results is a form nobody prints.
 *
 * ⚠️ SIGNED AT THE FOOT. A count with nobody's name on it settles no argument
 * later — which is the only reason a count is done at all.
 */

type Row = {
  asset_id: number;
  code: string;
  name: string;
  register_says?: string | null;
  found?: string | null;
  seen_at?: string | null;
  note?: string | null;
};

type Props = {
  branchName?: string;
  countedOn: string;
  rows: Row[];
  summary: { total: number; found: number; missing: number; damaged: number; not_looked: number };
};

const FOUND_NAMES: Record<string, string> = {
  found: 'stockUi.assetVerify.there',
  missing: 'stockUi.assetVerify.notThereCaps',
  damaged: 'uiLabel.Damaged',
};

const AssetVerificationPrint = React.forwardRef<HTMLDivElement, Props>(
  ({ branchName, countedOn, rows, summary }, ref) => {
    const { t } = useTranslation();

    return (
    <div ref={ref} className="print-container hidden print:block">
      <PrintStyles />

      <div className="print-page">
        <PadPrinting />

        <div className="mb-3 text-xs">
          <h1 className="mt-3 text-center text-lg font-bold">{t('stockUi.assetVerify.printTitle')}</h1>
          <div className="mt-1 text-center">
            {t('stockUi.assetVerify.countOfDate', { date: countedOn })}
            {branchName ? ` · ${branchName}` : ''}
          </div>

          <div className="mt-1 text-center">
            {t('stockUi.assetVerify.printSummary', {
              total: summary.total,
              found: summary.found,
              damaged: summary.damaged,
              missing: summary.missing,
              notLooked: summary.not_looked,
            })}
          </div>

          {/* ⚠️ Said on the paper: a sheet showing eleven missing chairs is not
              a sheet that has written eleven chairs off. */}
          {summary.missing ? (
            <div className="mt-1 text-center font-semibold">
              {t('stockUi.assetVerify.printNoWriteOff')}
            </div>
          ) : null}
        </div>

        <table className="w-full border-collapse text-[10px]">
          <thead>
            <tr>
              <th className="border border-black px-1 py-1 text-left">{t('uiLabel.Code')}</th>
              <th className="border border-black px-1 py-1 text-left">{t('uiLabel.Asset')}</th>
              <th className="border border-black px-1 py-1 text-left">{t('stockUi.assetVerify.colRegisterSays')}</th>
              <th className="border border-black px-1 py-1 text-left">{t('stockUi.assetVerify.colActuallyAt')}</th>
              <th className="border border-black px-1 py-1 text-center">{t('uiLabel.Found')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.asset_id}>
                <td className="border border-black px-1 py-1 font-mono">{row.code}</td>
                <td className="border border-black px-1 py-1">{row.name}</td>
                <td className="border border-black px-1 py-1">{row.register_says ?? ''}</td>
                {/* Left blank where nobody has said otherwise, so the same sheet
                    can be carried round and written on. */}
                <td className="border border-black px-1 py-1">{row.seen_at ?? ''}</td>
                <td className="border border-black px-1 py-1 text-center font-semibold">
                  {row.found ? (FOUND_NAMES[row.found] ? t(FOUND_NAMES[row.found]) : row.found) : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-10 flex justify-between text-[10px]">
          <div className="border-t border-black px-6 pt-1">{t('stockUi.assetVerify.countedBy')}</div>
          <div className="border-t border-black px-6 pt-1">{t('stockUi.assetVerify.checkedBy')}</div>
          <div className="border-t border-black px-6 pt-1">{t('stockUi.assetVerify.approvedBy')}</div>
        </div>

        {/* Pinned to every sheet: the page breaks here are the browser's, so a
            footer in the flow prints only on the last one. See PrintFooter. */}
        <PrintFooter fixed />
      </div>
    </div>
    );
  },
);

AssetVerificationPrint.displayName = 'AssetVerificationPrint';

export default AssetVerificationPrint;
