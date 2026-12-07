import dayjs from "dayjs";
import i18n from "../../../i18n";

/**
 * The 31-day cap the API puts on Product Profit Loss, Product Profit Summary
 * and Profit & Loss (Date Wise), both days counted. The message to show, or
 * null when the range may run.
 */
const dateRangeError = (start: Date, end: Date, maxDays = 31): string | null => {
  const days = dayjs(end).startOf("day").diff(dayjs(start).startOf("day"), "day") + 1;
  if (days < 1) return i18n.t("dateRange.endBeforeStart");
  if (days > maxDays) return i18n.t("dateRange.tooLong", { max: maxDays });
  return null;
};

export default dateRangeError;
