import { ICON_BUTTON_QUIET } from '../../../../theme/buttonStyles';
import { SURFACE } from '../../../../theme/surfaceStyles';
import { FIELD_SELECT } from '../../../../theme/fieldStyles';
import { useEffect, useState } from "react";
import { FiX } from "react-icons/fi";

import { Button } from "../../../../pages/UiElements/CustomButtons";
import httpService from "../../../services/httpService";
import { API_REPORT_BUSINESS_SUMMARY_DETAIL_URL } from "../../../services/apiRoutes";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import type { BusinessGroupRow, BusinessMonthInfo } from "./businessSummaryData";
import { rl } from '../../../../i18n/reportLabel';
import { toLocalMonth } from '../../../../i18n/mapper';
import i18n from '../../../../i18n';

type DetailItem = {
  coa4_id: number | null;
  name: string;
  opening: number;
  movement: number;
  closing: number;
};

type Props = {
  branchId: number;
  months: BusinessMonthInfo[];
  group: BusinessGroupRow;
  onClose: () => void;
};

const EMPTY_TOTAL = { opening: 0, movement: 0, closing: 0 };

const BusinessSummaryDetailModal = ({ branchId, months, group, onClose }: Props) => {
  // Opens on the latest month the report shows.
  const [month, setMonth] = useState<string>(months[months.length - 1]?.month ?? "");
  const [items, setItems] = useState<DetailItem[]>([]);
  const [total, setTotal] = useState(EMPTY_TOTAL);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await httpService.post(API_REPORT_BUSINESS_SUMMARY_DETAIL_URL, {
          branch_id: branchId,
          year: months.find((m) => m.month === month)?.year,
          month: months.find((m) => m.month === month)?.month_no,
          side: group.side,
          group: (group as any).name_en ?? group.name,
        });
        const payload = response?.data;
        if (!payload?.success) throw new Error(payload?.message || i18n.t('reportUiA.businessSummary.detailsLoadFailed'));

        const body = payload?.data?.data ?? payload?.data ?? {};
        if (cancelled) return;
        setItems(Array.isArray(body.items) ? body.items : []);
        setTotal(body.total ?? EMPTY_TOTAL);
      } catch (err: any) {
        if (cancelled) return;
        setItems([]);
        setTotal(EMPTY_TOTAL);
        setError(err?.response?.data?.message || err?.message || i18n.t('reportUiA.businessSummary.detailsLoadFailed'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [branchId, month, months, group.side, group.name]);

  const th = "border border-[rgb(var(--c-border))] px-2 py-1.5";
  const td = "border border-[rgb(var(--c-border))] px-2 py-1";

  return (
    <div className="fixed inset-0 z-1001 flex items-center justify-center bg-black/50 px-3 py-6">
      <div className={`flex max-h-full w-full max-w-3xl flex-col rounded-sm ${SURFACE} shadow-xl`}>
        <div className="flex items-center justify-between gap-3 border-b border-[rgb(var(--c-border))] px-4 py-3">
          <div>
            <h3 className="text-base font-semibold text-[rgb(var(--c-text))]">
              {group.name}
            </h3>
            <p className="text-xs text-[rgb(var(--c-text-muted))]">
              {rl("Accounts in this row, month by month. Opening is the previous month's closing.")}
            </p>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className={`${FIELD_SELECT} px-2 text-sm`}
              aria-label={rl("Month")}
            >
              {months.map((m) => (
                <option key={m.month} value={m.month}>
                  {i18n.language !== 'en' ? toLocalMonth(m.month, i18n.language) : m.label}
                </option>
              ))}
            </select>
            <Button
              type="button"
              onClick={onClose}
              className={`${ICON_BUTTON_QUIET} rounded-sm`}
            >
              <FiX className="text-lg" />
            </Button>
          </div>
        </div>

        <div className="overflow-auto p-4">
          {error ? (
            <div className="mb-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">{error}</div>
          ) : null}

          <table className="w-full border-collapse text-sm">
            <thead className="sticky top-0 bg-[rgb(var(--c-surface))]">
              <tr>
                <th className={`${th} w-12 text-center`}>{i18n.t('uiLabel.SL')}</th>
                <th className={`${th} text-left`}>{rl("Account")}</th>
                <th className={`${th} text-right`}>{rl("Opening")}</th>
                <th className={`${th} text-right`}>{rl("Movement")}</th>
                <th className={`${th} text-right`}>{rl("Closing")}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className={`${td} py-6 text-center`}>{rl("Loading...")}</td>
                </tr>
              ) : items.length ? (
                items.map((item, idx) => (
                  <tr key={`${item.coa4_id ?? "n"}-${idx}`}>
                    <td className={`${td} text-center`}>{idx + 1}</td>
                    <td className={td}>{item.name}</td>
                    <td className={`${td} text-right`}>{thousandSeparator(item.opening)}</td>
                    <td className={`${td} text-right`}>{thousandSeparator(item.movement)}</td>
                    <td className={`${td} text-right`}>{thousandSeparator(item.closing)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className={`${td} py-6 text-center`}>{rl("No accounts found")}</td>
                </tr>
              )}
            </tbody>
            {!loading && items.length ? (
              <tfoot>
                <tr className="font-bold">
                  <td colSpan={2} className={`${td} text-left`}>{rl("Total")}</td>
                  <td className={`${td} text-right`}>{thousandSeparator(total.opening)}</td>
                  <td className={`${td} text-right`}>{thousandSeparator(total.movement)}</td>
                  <td className={`${td} text-right`}>{thousandSeparator(total.closing)}</td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      </div>
    </div>
  );
};

export default BusinessSummaryDetailModal;
