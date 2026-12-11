"use strict";
import { jsx, jsxs } from "react/jsx-runtime";
import { TABLE_HEAD } from "../../../../theme/surfaceStyles";
import { buttonClass } from "../../../../theme/buttonStyles";
import { formatAppDate } from "../../../utils/utils-functions/appDate";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import customerHttpService from "../../../services/customerHttpService";
import { API_CUSTOMER_STATEMENT_URL } from "../../../services/apiRoutes";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import InputDatePicker from "../../../utils/fields/DatePicker";
import BranchDropdown from "../../../utils/utils-functions/BranchDropdown";
import CustomerVoucherModal from "./CustomerVoucherModal";
import { Button } from "../../../../pages/UiElements/CustomButtons";
const toInputDate = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};
const CustomerStatement = ({
  branchId,
  setBranchId,
  branches,
  setBranches
}) => {
  const { t } = useTranslation();
  const today = /* @__PURE__ */ new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const [startDate, setStartDate] = useState(monthStart);
  const [endDate, setEndDate] = useState(today);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [voucherId, setVoucherId] = useState(null);
  const fetchStatement = () => {
    setLoading(true);
    setError("");
    customerHttpService.get(API_CUSTOMER_STATEMENT_URL, {
      params: {
        start_date: startDate ? toInputDate(startDate) : void 0,
        end_date: endDate ? toInputDate(endDate) : void 0,
        branch_id: branchId || void 0
      }
    }).then((res) => {
      const data = res.data?.data;
      setRows(data?.rows || []);
      setSummary(data?.summary || null);
      if (Array.isArray(data?.branches)) setBranches(data.branches);
    }).catch((err) => {
      setError(err?.response?.data?.message || t("stockUi.customerDash.loadStatementFailed"));
      setRows([]);
      setSummary(null);
    }).finally(() => setLoading(false));
  };
  useEffect(() => {
    fetchStatement();
  }, [branchId]);
  const money = (n) => `Tk. ${thousandSeparator(Number(n || 0).toFixed(2))}`;
  return /* @__PURE__ */ jsxs("div", { children: [
    /* @__PURE__ */ jsx("h2", { className: "text-xl font-semibold text-[rgb(var(--c-text))] mb-3", children: t("stockUi.customerDash.accountStatement") }),
    /* @__PURE__ */ jsxs("div", { className: "mb-4 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap", children: [
      branches.length > 1 && /* @__PURE__ */ jsxs("div", { className: "col-span-2 w-full sm:w-52", children: [
        /* @__PURE__ */ jsx("label", { className: "text-[rgb(var(--c-text))] text-sm", children: t("uiLabel.Select Branch") }),
        /* @__PURE__ */ jsx(
          BranchDropdown,
          {
            value: branchId,
            onChange: (e) => setBranchId(e.target.value),
            className: "mt-0.5 w-full font-medium text-sm p-2",
            branchDdl: [{ id: "", name: t("uiLabel.All Branches") }, ...branches.map((b) => ({ id: String(b.id), name: b.name }))]
          }
        )
      ] }),
      /* @__PURE__ */ jsx("div", { className: "w-full sm:w-40", children: /* @__PURE__ */ jsx(
        InputDatePicker,
        {
          label: t("uiLabel.From"),
          className: "font-medium text-sm w-full ",
          selectedDate: startDate,
          setSelectedDate: setStartDate,
          setCurrentDate: setStartDate
        }
      ) }),
      /* @__PURE__ */ jsx("div", { className: "w-full sm:w-40", children: /* @__PURE__ */ jsx(
        InputDatePicker,
        {
          label: t("uiLabel.To"),
          className: "font-medium text-sm w-full ",
          selectedDate: endDate,
          setSelectedDate: setEndDate,
          setCurrentDate: setEndDate
        }
      ) }),
      /* @__PURE__ */ jsx(
        Button,
        {
          onClick: fetchStatement,
          disabled: loading,
          className: buttonClass("primary", "col-span-2 w-full justify-center px-4 text-sm sm:w-auto"),
          children: loading ? t("uiLabel.Loading...") : t("uiLabel.Show")
        }
      )
    ] }),
    error && /* @__PURE__ */ jsx("div", { className: "text-danger dark:text-rose-400 text-sm mb-3", children: error }),
    summary && /* @__PURE__ */ jsxs("div", { className: "grid grid-cols-2 gap-2 mb-4 text-center sm:gap-3 md:grid-cols-4", children: [
      /* @__PURE__ */ jsxs("div", { className: "p-3 bg-[rgb(var(--c-page))] ring-1 ring-[rgb(var(--c-border))]", children: [
        /* @__PURE__ */ jsx("p", { className: "text-xs text-[rgb(var(--c-text-muted))]", children: t("uiLabel.Opening") }),
        /* @__PURE__ */ jsx("p", { className: "break-words text-xs font-bold leading-tight text-[rgb(var(--c-text))] sm:text-sm", children: money(summary.opening_balance) })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "p-3 bg-[rgb(var(--c-page))] ring-1 ring-[rgb(var(--c-border))]", children: [
        /* @__PURE__ */ jsx("p", { className: "text-xs text-[rgb(var(--c-text-muted))]", children: t("stockUi.customerDash.totalDebit") }),
        /* @__PURE__ */ jsx("p", { className: "break-words text-xs font-bold leading-tight text-success dark:text-emerald-400 sm:text-sm", children: money(summary.total_debit) })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "p-3 bg-[rgb(var(--c-page))] ring-1 ring-[rgb(var(--c-border))]", children: [
        /* @__PURE__ */ jsx("p", { className: "text-xs text-[rgb(var(--c-text-muted))]", children: t("stockUi.customerDash.totalCredit") }),
        /* @__PURE__ */ jsx("p", { className: "break-words text-xs font-bold leading-tight text-cyan-700 dark:text-cyan-400 sm:text-sm", children: money(summary.total_credit) })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "p-3 bg-[rgb(var(--c-page))] ring-1 ring-[rgb(var(--c-border))]", children: [
        /* @__PURE__ */ jsx("p", { className: "text-xs text-[rgb(var(--c-text-muted))]", children: t("uiLabel.Closing") }),
        /* @__PURE__ */ jsx("p", { className: "break-words text-xs font-bold leading-tight text-primary dark:text-blue-400 sm:text-sm", children: money(summary.closing_balance) })
      ] })
    ] }),
    /* @__PURE__ */ jsx("div", { className: "-mx-3 overflow-x-auto px-3 sm:mx-0 sm:px-0", children: /* @__PURE__ */ jsxs("table", { className: "w-full min-w-[720px] text-sm border-collapse", children: [
      /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { className: TABLE_HEAD, children: [
        /* @__PURE__ */ jsx("th", { className: "p-2 text-left", children: t("uiLabel.Date") }),
        /* @__PURE__ */ jsx("th", { className: "p-2 text-left", children: t("uiLabel.Vr. No") }),
        /* @__PURE__ */ jsx("th", { className: "p-2 text-left", children: t("uiLabel.Particulars") }),
        /* @__PURE__ */ jsx("th", { className: "p-2 text-right", children: t("uiLabel.Debit") }),
        /* @__PURE__ */ jsx("th", { className: "p-2 text-right", children: t("uiLabel.Credit") }),
        /* @__PURE__ */ jsx("th", { className: "p-2 text-right", children: t("uiLabel.Balance") })
      ] }) }),
      /* @__PURE__ */ jsxs("tbody", { children: [
        /* @__PURE__ */ jsxs("tr", { className: "border-b border-[rgb(var(--c-border))] font-medium", children: [
          /* @__PURE__ */ jsx("td", { className: "p-2", colSpan: 5, children: t("uiLabel.Opening Balance") }),
          /* @__PURE__ */ jsx("td", { className: "p-2 text-right", children: summary ? money(summary.opening_balance) : "-" })
        ] }),
        rows.map((r, i) => /* @__PURE__ */ jsxs("tr", { className: "border-b border-[rgb(var(--c-border))] text-[rgb(var(--c-text))]", children: [
          /* @__PURE__ */ jsx("td", { className: "p-2", children: formatAppDate(r.vr_date) || r.vr_date }),
          /* @__PURE__ */ jsx("td", { className: "p-2", children: /* @__PURE__ */ jsx(
            Button,
            {
              type: "button",
              onClick: () => setVoucherId(r.mtm_id),
              className: "text-primary dark:text-blue-400 hover:underline",
              title: t("uiLabel.View voucher"),
              children: r.vr_no
            }
          ) }),
          /* @__PURE__ */ jsxs("td", { className: "p-2", children: [
            /* @__PURE__ */ jsx("div", { className: "font-medium text-[rgb(var(--c-text))]", children: r.ledger_name || t("stockUi.customerDash.transaction") }),
            r.remarks && r.remarks !== r.ledger_name && /* @__PURE__ */ jsx("div", { className: "text-xs text-[rgb(var(--c-text-muted))]", children: r.remarks })
          ] }),
          /* @__PURE__ */ jsx("td", { className: "p-2 text-right", children: r.debit ? thousandSeparator(r.debit.toFixed(2)) : "-" }),
          /* @__PURE__ */ jsx("td", { className: "p-2 text-right", children: r.credit ? thousandSeparator(r.credit.toFixed(2)) : "-" }),
          /* @__PURE__ */ jsx("td", { className: "p-2 text-right", children: thousandSeparator(r.balance.toFixed(2)) })
        ] }, i)),
        !loading && rows.length === 0 && /* @__PURE__ */ jsx("tr", { children: /* @__PURE__ */ jsx("td", { className: "p-4 text-center text-[rgb(var(--c-text-muted))]", colSpan: 6, children: t("stockUi.customerDash.noTransactions") }) })
      ] })
    ] }) }),
    voucherId !== null && /* @__PURE__ */ jsx(CustomerVoucherModal, { mtmId: voucherId, onClose: () => setVoucherId(null) })
  ] });
};
export default CustomerStatement;
