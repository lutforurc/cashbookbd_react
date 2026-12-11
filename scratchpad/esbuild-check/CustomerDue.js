"use strict";
import { jsx, jsxs } from "react/jsx-runtime";
import { TABLE_HEAD } from "../../../../theme/surfaceStyles";
import { formatAppDate } from "../../../utils/utils-functions/appDate";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import customerHttpService from "../../../services/customerHttpService";
import { API_CUSTOMER_DUES_URL } from "../../../services/apiRoutes";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
const statusClasses = {
  overdue: "bg-danger/10 dark:bg-danger/20 text-danger dark:text-rose-400",
  "due today": "bg-warning/15 text-[rgb(var(--c-text))]",
  upcoming: "bg-primary/10 dark:bg-primary/20 text-primary dark:text-blue-400",
  pending: "bg-[rgb(var(--c-page))] text-[rgb(var(--c-text-muted))]",
  partial: "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300"
};
const CustomerDue = () => {
  const { t } = useTranslation();
  const [dues, setDues] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setLoading(true);
    setError("");
    customerHttpService.get(API_CUSTOMER_DUES_URL).then((res) => {
      const data = res.data?.data;
      setDues(Array.isArray(data?.dues) ? data.dues : []);
      setSummary(data?.summary || null);
    }).catch((err) => {
      setError(err?.response?.data?.message || t("stockUi.customerDash.loadDuesFailed"));
      setDues([]);
      setSummary(null);
    }).finally(() => setLoading(false));
  }, []);
  const totalDue = dues.reduce((sum, d) => sum + Number(d.due_amount || 0), 0);
  const money = (n) => thousandSeparator(Number(n || 0).toFixed(2));
  return /* @__PURE__ */ jsxs("div", { children: [
    /* @__PURE__ */ jsxs("div", { className: "mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between", children: [
      /* @__PURE__ */ jsx("h2", { className: "text-lg font-semibold text-[rgb(var(--c-text))] sm:text-xl", children: t("stockUi.customerDash.outstandingDues") }),
      /* @__PURE__ */ jsxs("div", { className: "text-left sm:text-right", children: [
        /* @__PURE__ */ jsx("p", { className: "text-xs text-[rgb(var(--c-text-muted))]", children: t("stockUi.customerDash.totalDue") }),
        /* @__PURE__ */ jsxs("p", { className: "text-lg font-bold text-danger dark:text-rose-400", children: [
          "Tk. ",
          money(totalDue)
        ] })
      ] })
    ] }),
    summary?.early_discount_message && /* @__PURE__ */ jsx("div", { className: "mb-3 border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-[rgb(var(--c-text))]", children: summary.early_discount_message }),
    summary && /* @__PURE__ */ jsxs("div", { className: "grid grid-cols-2 gap-2 mb-4 text-center sm:gap-3 md:grid-cols-4", children: [
      /* @__PURE__ */ jsxs("div", { className: "p-3 bg-[rgb(var(--c-page))] ring-1 ring-[rgb(var(--c-border))]", children: [
        /* @__PURE__ */ jsx("p", { className: "text-xs text-[rgb(var(--c-text-muted))]", children: t("uiLabel.Total") }),
        /* @__PURE__ */ jsx("p", { className: "text-lg font-bold text-[rgb(var(--c-text))]", children: summary.total_installments })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "p-3 bg-[rgb(var(--c-page))] ring-1 ring-[rgb(var(--c-border))]", children: [
        /* @__PURE__ */ jsx("p", { className: "text-xs text-success dark:text-emerald-400", children: t("uiLabel.Paid") }),
        /* @__PURE__ */ jsx("p", { className: "text-lg font-bold text-success dark:text-emerald-400", children: summary.paid_installments })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "p-3 bg-[rgb(var(--c-page))] ring-1 ring-[rgb(var(--c-border))]", children: [
        /* @__PURE__ */ jsx("p", { className: "text-xs text-primary dark:text-blue-400", children: t("uiLabel.Due") }),
        /* @__PURE__ */ jsx("p", { className: "text-lg font-bold text-primary dark:text-blue-400", children: summary.due_installments })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "p-3 bg-[rgb(var(--c-page))] ring-1 ring-[rgb(var(--c-border))]", children: [
        /* @__PURE__ */ jsx("p", { className: "text-xs text-danger dark:text-rose-400", children: t("uiLabel.Overdue") }),
        /* @__PURE__ */ jsx("p", { className: "text-lg font-bold text-danger dark:text-rose-400", children: summary.overdue_installments })
      ] })
    ] }),
    error && /* @__PURE__ */ jsx("div", { className: "text-danger dark:text-rose-400 text-sm mb-3", children: error }),
    /* @__PURE__ */ jsx("div", { className: "-mx-3 overflow-x-auto px-3 sm:mx-0 sm:px-0", children: /* @__PURE__ */ jsxs("table", { className: "w-full min-w-[760px] text-sm border-collapse", children: [
      /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { className: TABLE_HEAD, children: [
        /* @__PURE__ */ jsx("th", { className: "p-2 text-left", children: t("uiLabel.Invoice") }),
        /* @__PURE__ */ jsx("th", { className: "p-2 text-center", children: t("uiLabel.Inst. No") }),
        /* @__PURE__ */ jsx("th", { className: "p-2 text-left", children: t("uiLabel.Due Date") }),
        /* @__PURE__ */ jsx("th", { className: "p-2 text-right", children: t("uiLabel.Amount") }),
        /* @__PURE__ */ jsx("th", { className: "p-2 text-right", children: t("uiLabel.Paid") }),
        /* @__PURE__ */ jsx("th", { className: "p-2 text-right", children: t("uiLabel.Due") }),
        /* @__PURE__ */ jsx("th", { className: "p-2 text-center", children: t("uiLabel.Status") })
      ] }) }),
      /* @__PURE__ */ jsxs("tbody", { children: [
        dues.map((d, i) => /* @__PURE__ */ jsxs("tr", { className: "border-b border-[rgb(var(--c-border))] text-[rgb(var(--c-text))]", children: [
          /* @__PURE__ */ jsx("td", { className: "p-2", children: d.invoice_no }),
          /* @__PURE__ */ jsx("td", { className: "p-2 text-center", children: d.installment_no }),
          /* @__PURE__ */ jsx("td", { className: "p-2", children: formatAppDate(d.due_date) || d.due_date }),
          /* @__PURE__ */ jsx("td", { className: "p-2 text-right", children: money(d.amount) }),
          /* @__PURE__ */ jsx("td", { className: "p-2 text-right", children: money(d.paid_amount) }),
          /* @__PURE__ */ jsx("td", { className: "p-2 text-right font-medium", children: money(d.due_amount) }),
          /* @__PURE__ */ jsx("td", { className: "p-2 text-center", children: /* @__PURE__ */ jsx("span", { className: `inline-block px-2 py-0.5 rounded text-xs capitalize ${statusClasses[d.status] || "bg-[rgb(var(--c-page))] text-[rgb(var(--c-text-muted))]"}`, children: t(`stockUi.customerDash.status.${d.status}`, { defaultValue: d.status }) }) })
        ] }, i)),
        !loading && dues.length === 0 && /* @__PURE__ */ jsx("tr", { children: /* @__PURE__ */ jsx("td", { className: "p-4 text-center text-[rgb(var(--c-text-muted))]", colSpan: 7, children: error ? "\u2014" : t("stockUi.customerDash.noDues") }) })
      ] })
    ] }) })
  ] });
};
export default CustomerDue;
