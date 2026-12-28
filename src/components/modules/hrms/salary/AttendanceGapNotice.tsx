import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import httpService from "../../../services/httpService";
import { API_SALARY_ATTENDANCE_GAPS_URL } from "../../../services/apiRoutes";

/**
 * Working days the salary will dock as absent only because no attendance (or
 * only a pending one) was entered -- POST /hrms/salary-attendance-gaps.
 * Pass no employee ids (e.g. an overtime sheet) and nothing is asked.
 */
export interface AttendanceGap {
  employee_id: number;
  missing_dates: string[];
  pending_dates: string[];
}

export const useAttendanceGaps = (branchId: string | number, monthId: string, employeeIds: number[]) => {
  const [gaps, setGaps] = useState<AttendanceGap[]>([]);
  const [recordedThrough, setRecordedThrough] = useState<string | null>(null);
  const idsKey = employeeIds.join(",");

  useEffect(() => {
    setGaps([]);
    if (!monthId || employeeIds.length === 0) return;

    let cancelled = false;
    httpService
      .post(API_SALARY_ATTENDANCE_GAPS_URL, { branch_id: Number(branchId) || undefined, month_id: monthId, employee_ids: employeeIds })
      .then((res: any) => {
        if (cancelled) return;
        setGaps(res?.data?.data?.employees ?? []);
        setRecordedThrough(res?.data?.data?.recorded_through ?? null);
      })
      // A failed check must not block the salary screen; it only loses the warning.
      .catch(() => {});

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId, monthId, idsKey]);

  return { gaps, recordedThrough };
};

const dayList = (dates: string[]) => dates.map((d) => d.slice(8, 10)).join(", ");

export const AttendanceGapNotice: React.FC<{
  gaps: AttendanceGap[];
  recordedThrough: string | null;
  nameOf: (employeeId: number) => string;
}> = ({ gaps, recordedThrough, nameOf }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  if (gaps.length === 0) return null;

  return (
    <div role="alert" className="mb-3 border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">{t("hrmSalaryForm.gapTitle", { count: gaps.length })}</span>
        <button type="button" className="underline" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          {open ? t("hrmSalaryForm.gapHide") : t("hrmSalaryForm.gapShow")}
        </button>
      </div>
      <p className="mt-1">{t("hrmSalaryForm.gapBody")}</p>
      {recordedThrough && <p className="mt-1">{t("hrmSalaryForm.gapRecordedThrough", { date: recordedThrough })}</p>}

      {open && (
        <table className="mt-2 w-full text-left">
          <thead>
            <tr>
              <th className="py-1 pr-3">#</th>
              <th className="py-1 pr-3">{t("uiLabel.Name")}</th>
              <th className="py-1 pr-3">{t("hrmSalaryForm.gapMissing")}</th>
              <th className="py-1">{t("hrmSalaryForm.gapPending")}</th>
            </tr>
          </thead>
          <tbody>
            {gaps.map((gap, index) => (
              <tr key={gap.employee_id} className="border-t border-amber-200 dark:border-amber-800">
                <td className="py-1 pr-3">{index + 1}</td>
                <td className="py-1 pr-3">{nameOf(gap.employee_id)}</td>
                <td className="py-1 pr-3">{gap.missing_dates.length ? `${gap.missing_dates.length} (${dayList(gap.missing_dates)})` : "-"}</td>
                <td className="py-1">{gap.pending_dates.length ? `${gap.pending_dates.length} (${dayList(gap.pending_dates)})` : "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};
