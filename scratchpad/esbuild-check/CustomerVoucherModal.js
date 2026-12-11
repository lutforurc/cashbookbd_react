"use strict";
import { jsx, jsxs } from "react/jsx-runtime";
import { ICON_BUTTON_QUIET, buttonClass } from "../../../../theme/buttonStyles";
import { useEffect, useRef, useState } from "react";
import { formatAppDate } from "../../../utils/utils-functions/appDate";
import { useReactToPrint } from "react-to-print";
import { useTranslation } from "react-i18next";
import { FiPrinter, FiX } from "react-icons/fi";
import customerHttpService from "../../../services/customerHttpService";
import { API_CUSTOMER_VOUCHER_URL } from "../../../services/apiRoutes";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import PurchaseInvoicePrint from "../../vouchers/print_items/PurchaseInvoicePrint";
import ElectronicsSalesInvoicePrint from "../../invoices/sales/ElectronicsSalesInvoicePrint";
import { formatMobile, useMobileFormat } from "../../../utils/utils-functions/mobileFormat";
import PrintStyles from "../../../utils/utils-functions/PrintStyles";
import { Button } from "../../../../pages/UiElements/CustomButtons";
const numberToWords = (num) => {
  if (!num || num === 0) return "Zero Taka Only";
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
  const teens = ["Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const belowThousand = (n2) => {
    let str = "";
    if (n2 >= 100) {
      str += `${ones[Math.floor(n2 / 100)]} Hundred `;
      n2 %= 100;
    }
    if (n2 >= 10 && n2 < 20) {
      str += `${teens[n2 - 10]} `;
    } else {
      if (n2 >= 20) {
        str += `${tens[Math.floor(n2 / 10)]} `;
        n2 %= 10;
      }
      if (n2 > 0) str += `${ones[n2]} `;
    }
    return str.trim();
  };
  let result = "";
  let n = Math.floor(num);
  if (n >= 1e7) {
    result += `${belowThousand(Math.floor(n / 1e7))} Crore `;
    n %= 1e7;
  }
  if (n >= 1e5) {
    result += `${belowThousand(Math.floor(n / 1e5))} Lakh `;
    n %= 1e5;
  }
  if (n >= 1e3) {
    result += `${belowThousand(Math.floor(n / 1e3))} Thousand `;
    n %= 1e3;
  }
  if (n > 0) result += belowThousand(n);
  return `${result.trim()} Taka Only`;
};
const nowStamp = () => {
  const d = /* @__PURE__ */ new Date();
  const p = (x) => String(x).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};
const fmtDateTime = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const p = (x) => String(x).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};
const CustomerVoucherModal = ({ mtmId, onClose }) => {
  const { t } = useTranslation();
  const mobileFormat = useMobileFormat();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const printRef = useRef(null);
  const invoice = data?.invoice;
  const isInvoice = Boolean(
    (invoice?.type === "purchase" || invoice?.type === "sales") && invoice?.data
  );
  const invoiceTitle = invoice?.type === "purchase" ? "Purchase Invoice" : "Sales Invoice";
  const invoiceTitleLabel = t(`uiLabel.${invoiceTitle}`);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: isInvoice ? `${invoiceTitle}-${data?.voucher?.vr_no || mtmId}` : data?.voucher?.vr_no ? `Voucher-${data.voucher.vr_no}` : "Voucher"
  });
  useEffect(() => {
    setLoading(true);
    setError("");
    customerHttpService.get(`${API_CUSTOMER_VOUCHER_URL}${mtmId}`).then((res) => setData(res.data?.data || null)).catch((err) => setError(err?.response?.data?.message || t("stockUi.customerDash.loadVoucherFailed"))).finally(() => setLoading(false));
  }, [mtmId]);
  const company = data?.company;
  const branch = data?.branch;
  const voucher = data?.voucher;
  const head = data?.head;
  const amount = Number(head?.amount || 0);
  return /* @__PURE__ */ jsx("div", { className: "fixed inset-0 z-1001 flex items-center justify-center bg-black/50 px-2 py-3 sm:px-3 sm:py-6", onClick: onClose, children: /* @__PURE__ */ jsxs("div", { className: "w-full max-w-3xl bg-[rgb(var(--c-surface))] shadow-xl ring-1 ring-[rgb(var(--c-border))]", onClick: (e) => e.stopPropagation(), children: [
    /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3", children: [
      /* @__PURE__ */ jsx("h3", { className: "text-base font-semibold text-[rgb(var(--c-text))]", children: isInvoice ? invoiceTitleLabel : t("uiLabel.Voucher") }),
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
        /* @__PURE__ */ jsxs(
          Button,
          {
            onClick: handlePrint,
            disabled: loading || !!error,
            className: buttonClass("primary", "gap-1.5 px-4 text-sm"),
            children: [
              /* @__PURE__ */ jsx(FiPrinter, {}),
              " ",
              t("uiLabel.Print")
            ]
          }
        ),
        /* @__PURE__ */ jsx(
          Button,
          {
            onClick: onClose,
            className: `${ICON_BUTTON_QUIET} w-8 rounded-full`,
            children: /* @__PURE__ */ jsx(FiX, {})
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ jsxs("div", { className: "max-h-[80vh] overflow-x-auto overflow-y-auto p-2 sm:p-3", children: [
      loading && /* @__PURE__ */ jsx("p", { className: "py-8 text-center text-[rgb(var(--c-text-muted))]", children: t("uiLabel.Loading...") }),
      error && /* @__PURE__ */ jsx("p", { className: "py-8 text-center text-danger dark:text-rose-400", children: error }),
      !loading && !error && isInvoice && (invoice.type === "purchase" ? /* @__PURE__ */ jsx(
        PurchaseInvoicePrint,
        {
          ref: printRef,
          data: invoice.data,
          rowsPerPage: 12,
          fontSize: 12
        }
      ) : /* @__PURE__ */ jsx(
        ElectronicsSalesInvoicePrint,
        {
          ref: printRef,
          data: invoice.data,
          rowsPerPage: 12,
          fontSize: 12
        }
      )),
      !loading && !error && voucher && !isInvoice && /* ===== Printable voucher (always light, like a real document) ===== */
      /* @__PURE__ */ jsxs("div", { ref: printRef, className: "bg-white p-4 text-[13px] text-gray-900 sm:p-6", children: [
        /* @__PURE__ */ jsx(PrintStyles, {}),
        /* @__PURE__ */ jsx("style", { children: `@media print {}` }),
        /* @__PURE__ */ jsxs("div", { className: "text-center", children: [
          /* @__PURE__ */ jsx("h1", { className: "text-2xl font-bold uppercase", children: company?.name }),
          company?.address && /* @__PURE__ */ jsx("div", { children: company.address }),
          company?.phone && /* @__PURE__ */ jsx("div", { children: formatMobile(company.phone, mobileFormat) })
        ] }),
        /* @__PURE__ */ jsx("div", { className: "mt-2 border-t-2 border-gray-900" }),
        /* @__PURE__ */ jsx("div", { className: "mt-1 flex justify-between text-xs", children: /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsxs("b", { children: [
              t("uiLabel.Branch"),
              ":"
            ] }),
            " ",
            branch?.name
          ] }),
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsxs("b", { children: [
              t("uiLabel.Address"),
              ":"
            ] }),
            " ",
            branch?.address
          ] })
        ] }) }),
        /* @__PURE__ */ jsx("h2", { className: "my-4 text-center text-lg font-bold uppercase", children: voucher.title }),
        /* @__PURE__ */ jsxs("div", { className: "mb-3 flex justify-between", children: [
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsxs("b", { children: [
              t("uiLabel.Voucher No"),
              ":"
            ] }),
            " ",
            voucher.vr_no
          ] }),
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsxs("b", { children: [
              t("uiLabel.Date"),
              ":"
            ] }),
            " ",
            formatAppDate(voucher.vr_date) || voucher.vr_date
          ] })
        ] }),
        /* @__PURE__ */ jsxs("table", { className: "w-full border-collapse", children: [
          /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
            /* @__PURE__ */ jsx("th", { className: "border border-black px-2 py-1 text-left", children: t("uiLabel.Head of Account") }),
            /* @__PURE__ */ jsx("th", { className: "w-40 border border-black px-2 py-1 text-right", children: t("stockUi.customerDash.amountTaka") })
          ] }) }),
          /* @__PURE__ */ jsxs("tbody", { children: [
            /* @__PURE__ */ jsxs("tr", { style: { height: "110px" }, children: [
              /* @__PURE__ */ jsx("td", { className: "border border-black px-2 align-top", children: /* @__PURE__ */ jsxs("div", { className: "pt-1", children: [
                /* @__PURE__ */ jsx("div", { children: head?.head_of_account }),
                (head?.party_manual_address || head?.party_address) && /* @__PURE__ */ jsx("div", { children: head.party_manual_address || head.party_address }),
                String(head?.party_mobile || "").length > 5 && /* @__PURE__ */ jsx("div", { children: formatMobile(head.party_mobile, mobileFormat) }),
                head?.remarks && /* @__PURE__ */ jsx("div", { children: head.remarks })
              ] }) }),
              /* @__PURE__ */ jsx("td", { className: "border border-black px-2 text-right align-middle", children: thousandSeparator(amount) })
            ] }),
            /* @__PURE__ */ jsxs("tr", { children: [
              /* @__PURE__ */ jsx("td", { className: "border border-black px-2 py-1 text-right font-semibold", children: t("stockUi.customerDash.totalAmountTaka") }),
              /* @__PURE__ */ jsx("td", { className: "border border-black px-2 py-1 text-right font-semibold", children: thousandSeparator(amount) })
            ] })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "mt-3", children: [
          /* @__PURE__ */ jsxs("b", { children: [
            t("stockUi.customerDash.takaInWord"),
            ":"
          ] }),
          " ",
          numberToWords(amount)
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "mt-12 grid grid-cols-3 gap-6 text-xs", children: [
          /* @__PURE__ */ jsx("div", { children: /* @__PURE__ */ jsx("div", { className: "w-40 max-w-full border-t border-black pt-1 text-center", children: t("uiLabel.Received By") }) }),
          /* @__PURE__ */ jsxs("div", { className: "text-center", children: [
            /* @__PURE__ */ jsx("div", { className: "mx-auto w-40 max-w-full border-t border-black pt-1", children: t("stockUi.customerDash.preparedBy") }),
            voucher.prepared_by && /* @__PURE__ */ jsx("div", { className: "mt-1", children: voucher.prepared_by }),
            voucher.created_at && /* @__PURE__ */ jsx("div", { children: fmtDateTime(voucher.created_at) })
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "text-center", children: [
            /* @__PURE__ */ jsx("div", { className: "mx-auto w-40 max-w-full border-t border-black pt-1", children: t("stockUi.customerDash.approvedBy") }),
            voucher.approved_by && /* @__PURE__ */ jsx("div", { className: "mt-1", children: voucher.approved_by })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "mt-4 flex justify-between text-xs text-black", children: [
          /* @__PURE__ */ jsx("span", { children: t("stockUi.customerDash.systemGenerated") }),
          /* @__PURE__ */ jsx("span", { children: t("stockUi.customerDash.printedAt", { time: nowStamp() }) })
        ] })
      ] })
    ] })
  ] }) });
};
export default CustomerVoucherModal;
