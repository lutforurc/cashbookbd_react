"use strict";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { tabPill, TabLabel } from "../../../utils/others/RouteTabs";
import { useState, useEffect } from "react";
import { useTranslation, Trans } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import Table from "../../../utils/others/Table";
import StatusIcon from "../../../utils/utils-functions/StatusIcon";
import DarkModeSwitcher from "../../../Header/DarkModeSwitcher";
import {
  FiLogOut,
  FiShoppingBag,
  FiCreditCard,
  FiTrendingUp,
  FiLayers,
  FiCheckCircle,
  FiClock,
  FiAlertTriangle,
  FiGrid,
  FiFileText,
  FiPhone,
  FiMapPin
} from "react-icons/fi";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import { logout } from "../../../../features/customerAuthReducer";
import customerHttpService from "../../../services/customerHttpService";
import { API_CUSTOMER_SUMMARY_URL } from "../../../services/apiRoutes";
import CustomerStatement from "./CustomerStatement";
import CustomerDue from "./CustomerDue";
import { formatMobile, useMobileFormat } from "../../../utils/utils-functions/mobileFormat";
import { Button } from "../../../../pages/UiElements/CustomButtons";
import HelmetTitle from "../../../utils/others/HelmetTitle";
import { buttonClass } from "../../../../theme/buttonStyles";
import { CARD, Tile } from "../../dashboard/dashboardKit";
const CustomerDashboard = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const customer = useSelector((state) => state.customerAuth);
  const mobileFormat = useMobileFormat();
  const [activeTab, setActiveTab] = useState("overview");
  const [installments, setInstallments] = useState(null);
  const [payment, setPayments] = useState([]);
  const [paymentHistory, setPaymentHistory] = useState([]);
  useEffect(() => {
  }, [customer]);
  const [profile, setProfile] = useState({
    id: 0,
    name: "",
    phone: "",
    address: "",
    photoUrl: ""
  });
  const [photoFailed, setPhotoFailed] = useState(false);
  const [summary, setSummary] = useState({
    totalInstallments: 0,
    paid: 0,
    due: 0,
    overdue: 0,
    earlyPaymentMessage: "",
    total: []
  });
  const [branchId, setBranchId] = useState("");
  const [branches, setBranches] = useState([]);
  const [branchTotals, setBranchTotals] = useState(null);
  useEffect(() => {
    customerHttpService.get(API_CUSTOMER_SUMMARY_URL, { params: { branch_id: branchId || void 0 } }).then((res) => {
      const d = res.data?.data;
      if (d) setBranchTotals({ total_debit: Number(d.total_debit || 0), total_credit: Number(d.total_credit || 0) });
    }).catch(() => {
    });
  }, [branchId]);
  useEffect(() => {
    const currentCustomer = customer?.me.data?.user;
    setInstallments(customer?.me.data?.installments?.original?.data?.data);
    if (currentCustomer?.id) {
      setProfile({
        id: currentCustomer.id,
        name: currentCustomer.name,
        phone: currentCustomer.mobile,
        address: currentCustomer.manual_address || currentCustomer.address || "",
        // The API resolves this to an absolute URL; the portal never has to
        // work out where the file lives.
        photoUrl: customer?.me?.data?.photo_url || ""
      });
      setPhotoFailed(false);
    }
    const summeries = customer?.me.data?.payments?.original?.data?.data.summary;
    if (summeries) {
      setSummary({
        totalInstallments: summeries.total_installments,
        paid: summeries.paid_installments,
        due: summeries.due_installments,
        overdue: summeries.overdue_installments,
        earlyPaymentMessage: summeries.early_discount_message,
        total: customer?.me?.data?.summery
      });
    }
    const raw = customer?.me?.data?.payments?.original?.data?.data?.data;
    if (raw && Array.isArray(raw)) {
      setPayments(raw);
    }
    const firstInstallment = customer?.me?.data?.installments?.original?.data?.data?.[0];
    if (firstInstallment?.payments) {
      setPaymentHistory(firstInstallment.payments);
    }
  }, [customer]);
  const paymentList = customer?.me?.data?.payments?.original?.data?.data?.payments || [];
  const allPayments = paymentList.map((pay) => ({
    id: pay.id,
    vr_no: pay.main_transaction?.vr_no || pay.main_trx_id,
    // main_transaction থেকে vr_no
    paid_at: pay.paid_at,
    amount: pay.amount,
    installment_no: pay.installment?.installment_no,
    // installment relation থেকে
    due_date: pay.installment?.due_date,
    status: pay.installment?.status,
    invoice_no: pay.installment?.invoice_no ?? null
    // future-proof
  }));
  const columns = [
    {
      key: "sl_number",
      header: t("uiLabel.Sl. No"),
      width: "90px",
      headerClass: "text-center",
      cellClass: "text-center"
    },
    {
      key: "invoice_no",
      header: t("uiLabel.Invoice No"),
      headerClass: "text-center",
      cellClass: "text-center"
    },
    {
      key: "installment_no",
      header: t("uiLabel.Inst. No"),
      width: "90px",
      headerClass: "text-center",
      cellClass: "text-center"
    },
    {
      key: "due_date",
      header: t("uiLabel.Due Date"),
      width: "100px",
      render: (row) => {
        return /* @__PURE__ */ jsx(Fragment, { children: /* @__PURE__ */ jsx("div", { children: row.due_date }) });
      }
    },
    {
      key: "amount",
      header: t("uiLabel.Amount"),
      width: "100px",
      headerClass: "text-center",
      cellClass: "text-center"
    },
    {
      key: "status",
      header: t("uiLabel.Status"),
      width: "100px",
      render: (row) => /* @__PURE__ */ jsx(StatusIcon, { status: row.status })
    }
  ];
  const paymentsColumns = [
    {
      key: "vr_no",
      header: t("uiLabel.Vr. No"),
      width: "90px",
      headerClass: "text-center",
      cellClass: "text-center"
    },
    {
      key: "paid_at",
      header: t("stockUi.customerDash.vrDate"),
      width: "90px",
      headerClass: "text-center",
      cellClass: "text-center"
    },
    {
      key: "installment_id",
      header: t("uiLabel.Inst. No"),
      width: "90px",
      headerClass: "text-center",
      cellClass: "text-center"
    },
    {
      key: "amount",
      header: t("uiLabel.Amount"),
      width: "90px",
      headerClass: "text-right",
      cellClass: "text-right",
      render: (row) => {
        return /* @__PURE__ */ jsx(Fragment, { children: /* @__PURE__ */ jsxs("div", { className: "text-right", children: [
          "Tk. ",
          thousandSeparator(row.amount)
        ] }) });
      }
    }
  ];
  const initials = (profile.name || "Customer").replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "C";
  const totalDebit = branchTotals ? branchTotals.total_debit : Number(summary.total?.[0]?.total_debit || 0);
  const totalCredit = branchTotals ? branchTotals.total_credit : Number(summary.total?.[0]?.total_credit || 0);
  const balance = totalDebit - totalCredit;
  const money = (n) => thousandSeparator(Number(n || 0).toFixed(2));
  return /* @__PURE__ */ jsx("div", { className: "min-h-screen bg-[rgb(var(--c-page))] transition-colors", children: /* @__PURE__ */ jsxs("div", { className: "mx-auto w-full max-w-(--breakpoint-2xl) space-y-4 px-3 py-4 sm:space-y-5 sm:px-6 sm:py-6", children: [
    /* @__PURE__ */ jsx(HelmetTitle, { title: t("menuLabel.Customer Dashboard") }),
    /* @__PURE__ */ jsx("div", { className: `${CARD} p-4 sm:p-5`, children: /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between", children: [
      /* @__PURE__ */ jsxs("div", { className: "flex min-w-0 items-center gap-3 sm:gap-4", children: [
        /* @__PURE__ */ jsx("div", { className: "h-12 w-12 shrink-0 overflow-hidden rounded-full ring-2 ring-[rgb(var(--c-border))] sm:h-14 sm:w-14", children: profile.photoUrl && !photoFailed ? /* @__PURE__ */ jsx(
          "img",
          {
            src: profile.photoUrl,
            alt: profile.name || t("uiLabel.Customer"),
            onError: () => setPhotoFailed(true),
            className: "h-full w-full object-cover"
          }
        ) : /* @__PURE__ */ jsx("div", { className: "flex h-full w-full items-center justify-center bg-primary text-lg font-bold text-white sm:text-xl", children: initials }) }),
        /* @__PURE__ */ jsxs("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx("p", { className: "text-xs text-[rgb(var(--c-text-muted))]", children: t("stockUi.customerDash.welcomeBack") }),
          /* @__PURE__ */ jsx("h1", { className: "truncate text-lg font-bold text-[rgb(var(--c-text))] sm:text-2xl", children: profile.name || t("uiLabel.Customer") }),
          /* @__PURE__ */ jsxs("div", { className: "mt-1 flex flex-col gap-x-4 gap-y-0.5 text-xs text-[rgb(var(--c-text-muted))] sm:flex-row sm:flex-wrap sm:text-sm", children: [
            profile.phone && /* @__PURE__ */ jsxs("span", { className: "flex items-center gap-1.5", children: [
              /* @__PURE__ */ jsx(FiPhone, { className: "h-3.5 w-3.5 shrink-0" }),
              formatMobile(profile.phone, mobileFormat)
            ] }),
            profile.address && /* @__PURE__ */ jsxs("span", { className: "flex items-start gap-1.5", children: [
              /* @__PURE__ */ jsx(FiMapPin, { className: "mt-0.5 h-3.5 w-3.5 shrink-0" }),
              /* @__PURE__ */ jsx("span", { children: profile.address })
            ] })
          ] })
        ] })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "flex shrink-0 items-center gap-2 max-sm:w-full", children: [
        /* @__PURE__ */ jsx(DarkModeSwitcher, {}),
        /* @__PURE__ */ jsxs(
          Button,
          {
            onClick: () => dispatch(logout()),
            className: buttonClass("primary", "gap-1.5 px-4 text-sm max-sm:flex-1"),
            children: [
              /* @__PURE__ */ jsx(FiLogOut, {}),
              /* @__PURE__ */ jsx("span", { children: t("stockUi.customerDash.logout") })
            ]
          }
        )
      ] })
    ] }) }),
    /* @__PURE__ */ jsxs("div", { className: "grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4", children: [
      /* @__PURE__ */ jsx(
        Tile,
        {
          label: t("uiLabel.Total Received"),
          value: money(totalDebit),
          icon: /* @__PURE__ */ jsx(FiShoppingBag, { className: "text-success dark:text-emerald-400" })
        }
      ),
      /* @__PURE__ */ jsx(
        Tile,
        {
          label: t("stockUi.customerDash.totalPayment"),
          value: money(totalCredit),
          icon: /* @__PURE__ */ jsx(FiCreditCard, { className: "text-primary dark:text-blue-400" })
        }
      ),
      /* @__PURE__ */ jsx("div", { className: "sm:col-span-2 [&>div]:h-full", children: /* @__PURE__ */ jsx(
        Tile,
        {
          lead: true,
          label: balance > 0 ? t("stockUi.customerDash.balanceDue") : t("uiLabel.Balance"),
          value: money(balance),
          icon: /* @__PURE__ */ jsx(FiTrendingUp, {}),
          tone: balance > 0 ? "text-danger dark:text-rose-400" : void 0,
          working: balance > 0 ? t("stockUi.customerDash.receivedLessHint") : void 0
        }
      ) })
    ] }),
    /* @__PURE__ */ jsxs("div", { className: CARD, children: [
      /* @__PURE__ */ jsx(
        "nav",
        {
          role: "tablist",
          "aria-label": t("stockUi.customerDash.accountSections"),
          className: "flex gap-2 overflow-x-auto border-b border-[rgb(var(--c-border))] px-2 py-3 sm:px-3",
          children: [
            { key: "overview", label: t("uiLabel.Overview"), icon: /* @__PURE__ */ jsx(FiGrid, {}) },
            { key: "statement", label: t("menuLabel.Statement"), icon: /* @__PURE__ */ jsx(FiFileText, {}) },
            { key: "due", label: t("uiLabel.Due"), icon: /* @__PURE__ */ jsx(FiClock, {}) },
            { key: "installments", label: t("menuLabel.Installments"), icon: /* @__PURE__ */ jsx(FiLayers, {}) },
            { key: "payments", label: t("stockUi.customerDash.payments"), icon: /* @__PURE__ */ jsx(FiCreditCard, {}) }
          ].map((tab) => {
            const active = activeTab === tab.key;
            return /* @__PURE__ */ jsxs(
              "button",
              {
                type: "button",
                role: "tab",
                "aria-selected": active,
                onClick: () => setActiveTab(tab.key),
                className: `shrink-0 ${tabPill(active)}`,
                children: [
                  tab.icon,
                  /* @__PURE__ */ jsx(TabLabel, { children: tab.label })
                ]
              },
              tab.key
            );
          })
        }
      ),
      /* @__PURE__ */ jsxs("div", { className: "p-3 sm:p-4", children: [
        activeTab === "overview" && /* @__PURE__ */ jsxs("div", { className: "space-y-5", children: [
          summary.earlyPaymentMessage && /* @__PURE__ */ jsxs("div", { className: "flex items-start gap-2 border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-[rgb(var(--c-text))]", children: [
            /* @__PURE__ */ jsx("span", { children: "\u{1F381}" }),
            /* @__PURE__ */ jsx("span", { children: summary.earlyPaymentMessage })
          ] }),
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("h2", { className: "mb-3 text-base font-semibold text-[rgb(var(--c-text))]", children: t("uiLabel.Installment Summary") }),
            /* @__PURE__ */ jsx("div", { className: "grid grid-cols-2 gap-3 lg:grid-cols-4", children: [
              { id: "total", label: t("uiLabel.Total"), value: summary.totalInstallments, icon: /* @__PURE__ */ jsx(FiLayers, {}), alert: false },
              { id: "paid", label: t("uiLabel.Paid"), value: summary.paid, icon: /* @__PURE__ */ jsx(FiCheckCircle, { className: "text-success dark:text-emerald-400" }), alert: false },
              { id: "due", label: t("uiLabel.Due"), value: summary.due, icon: /* @__PURE__ */ jsx(FiClock, { className: "text-primary dark:text-blue-400" }), alert: false },
              { id: "overdue", label: t("uiLabel.Overdue"), value: summary.overdue, icon: /* @__PURE__ */ jsx(FiAlertTriangle, { className: "text-danger dark:text-rose-400" }), alert: true }
            ].map((s) => /* @__PURE__ */ jsx(
              Tile,
              {
                label: s.label,
                value: String(s.value ?? 0),
                icon: s.icon,
                tone: s.alert && Number(s.value) > 0 ? "text-danger dark:text-rose-400" : void 0
              },
              s.id
            )) })
          ] }),
          /* @__PURE__ */ jsx("div", { className: "border border-dashed border-[rgb(var(--c-border))] p-4 text-center text-sm text-[rgb(var(--c-text-muted))]", children: /* @__PURE__ */ jsx(
            Trans,
            {
              i18nKey: "stockUi.customerDash.overviewHint",
              components: {
                s: /* @__PURE__ */ jsx(
                  Button,
                  {
                    type: "button",
                    onClick: () => setActiveTab("statement"),
                    className: "font-medium text-primary dark:text-blue-400 underline-offset-2 hover:underline"
                  }
                ),
                d: /* @__PURE__ */ jsx(
                  Button,
                  {
                    type: "button",
                    onClick: () => setActiveTab("due"),
                    className: "font-medium text-primary dark:text-blue-400 underline-offset-2 hover:underline"
                  }
                )
              }
            }
          ) })
        ] }),
        activeTab === "statement" && /* @__PURE__ */ jsx(
          CustomerStatement,
          {
            branchId,
            setBranchId,
            branches,
            setBranches
          }
        ),
        activeTab === "due" && /* @__PURE__ */ jsx(CustomerDue, {}),
        activeTab === "installments" && /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("h2", { className: "mb-3 text-base font-semibold text-[rgb(var(--c-text))]", children: t("uiLabel.Installment Information") }),
          /* @__PURE__ */ jsx("div", { className: "-mx-3 overflow-x-auto px-3 sm:mx-0 sm:px-0", children: /* @__PURE__ */ jsx(Table, { columns, data: installments || [] }) })
        ] }),
        activeTab === "payments" && /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("h2", { className: "mb-3 text-base font-semibold text-[rgb(var(--c-text))]", children: t("uiLabel.Payment History") }),
          /* @__PURE__ */ jsx("div", { className: "-mx-3 overflow-x-auto px-3 sm:mx-0 sm:px-0", children: /* @__PURE__ */ jsx(Table, { columns: paymentsColumns, data: allPayments || [] }) })
        ] }),
        activeTab === "others" && /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("h2", { className: "mb-3 text-base font-semibold text-[rgb(var(--c-text))]", children: t("uiLabel.Payment History") }),
          /* @__PURE__ */ jsx("div", { className: "-mx-3 overflow-x-auto px-3 sm:mx-0 sm:px-0", children: /* @__PURE__ */ jsx(Table, { columns: paymentsColumns, data: allPayments || [] }) })
        ] })
      ] })
    ] })
  ] }) });
};
export default CustomerDashboard;
