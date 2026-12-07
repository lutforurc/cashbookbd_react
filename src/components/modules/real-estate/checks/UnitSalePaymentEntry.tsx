import { CARD } from '../../../../theme/surfaceStyles';
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiArrowLeft, FiSave, FiSearch } from "react-icons/fi";
import dayjs from "dayjs";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";

import HelmetTitle from "../../../utils/others/HelmetTitle";
import InputElement from "../../../utils/fields/InputElement";
import DropdownCommon from "../../../utils/utils-functions/DropdownCommon";
import { ButtonLoading } from "../../../../pages/UiElements/CustomButtons";
import InputDatePicker from "../../../utils/fields/DatePicker";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import { CHEQUE_STATUSES, ENTRY_STATUSES, PAYMENT_MODES, PAYMENT_TYPES } from "./checkContents";
import { getCoal3ByCoal4 } from "../../chartofaccounts/levelthree/coal3Sliders";
import httpService from "../../../services/httpService";
import { toast } from "react-toastify";
import { unitSalePaymentCreate, unitSalePaymentsDdl } from "./unitSalePaymentsSlice";
import { trxDateToDate, trxDateToIso } from "../../../utils/utils-functions/transactionDate";
import { formatMobile, useMobileFormat } from "../../../utils/utils-functions/mobileFormat";

const LIST_PATH = "/admin/unit-payment-list";

type FormState = {
  booking_id: string;
  receipt_no: string;
  payment_date: string;
  amount: string | number;
  payment_type: string;
  payment_mode: string;
  reference_no: string;
  bank_name: string;
  branch_name: string;
  coal4_id: string;
  cheque_collect_status: string;
  cheque_deposit_due_date: string;
  cheque_collect_date: string;
  cheque_bounce_date: string;
  cheque_return_reason: string;
  status: string;
};

const initialForm: FormState = {
  booking_id: "",
  receipt_no: "",
  payment_date: dayjs().format("YYYY-MM-DD"),
  amount: "",
  payment_type: "",
  payment_mode: "",
  reference_no: "",
  bank_name: "",
  branch_name: "",
  coal4_id: "",
  cheque_collect_status: "",
  cheque_deposit_due_date: "",
  cheque_collect_date: "",
  cheque_bounce_date: "",
  cheque_return_reason: "",
  status: "PENDING",
};

export default function UnitSalePaymentEntry() {
  const { t } = useTranslation();
  const coal3 = useSelector((s: any) => s.coal3);
  const mobileFormat = useMobileFormat();
  const unitSalePayments = useSelector((s: any) => s.unitPayments);
  const settings = useSelector((s: any) => s.settings);
  const dispatch = useDispatch<any>();

  // Entries belong to the branch's open transaction date, which trails the
  // calendar until day close runs. Fall back to today only if it is unknown.
  const trxDt = settings?.data?.trx_dt;
  const defaultPaymentDate = trxDateToIso(trxDt) || dayjs().format("YYYY-MM-DD");
  const defaultPaymentDateObj = trxDateToDate(trxDt) ?? new Date();
  const navigate = useNavigate();
  const location = useLocation();
  const navigationState = (location.state ?? {}) as any;

  const [form, setForm] = useState<FormState>({
    ...initialForm,
    payment_date: defaultPaymentDate,
  });
  const [ddlBankList, setDdlBankList] = useState<any[]>([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saleSummary, setSaleSummary] = useState<any>(null);
  const [prefillApplied, setPrefillApplied] = useState(false);

  const errMsg = (e: any, fallback: string) =>
    e?.response?.data?.message || e?.message || fallback;

  const [paymentDateObj, setPaymentDateObj] = useState<Date | null>(defaultPaymentDateObj);
  // Once the user picks a date, stop overwriting it when settings refresh.
  const [paymentDateTouched, setPaymentDateTouched] = useState(false);
  const [chequeDueDateObj, setChequeDueDateObj] = useState<Date | null>(null);
  const [chequeCollectDateObj, setChequeCollectDateObj] = useState<Date | null>(null);
  const [chequeBounceDateObj, setChequeBounceDateObj] = useState<Date | null>(null);

  const isCheque = useMemo(() => form.payment_mode === "CHEQUE", [form.payment_mode]);
  const needsBankReceivedAccount = useMemo(
    () => ["CHEQUE", "BANK_TRANSFER"].includes(form.payment_mode),
    [form.payment_mode]
  );
  const canEditEntryStatus = useMemo(
    () => ["CHEQUE", "BANK_TRANSFER"].includes(form.payment_mode),
    [form.payment_mode]
  );
  const isChequeBouncedOrCancelled = useMemo(
    () => isCheque && ["BOUNCED", "CANCELLED"].includes(form.cheque_collect_status || ""),
    [isCheque, form.cheque_collect_status]
  );
  const saleOptionsLoading = unitSalePayments?.ddlLoading || false;

  const resolveSaleId = (r: any) =>
    String(
      r?.id ??
        r?.booking_id ??
        r?.unit_sale_id ??
        r?.sale_id ??
        r?.booking?.id ??
        r?.booking?.booking_id ??
        ""
    );

  const resolveUnitId = (r: any) =>
    String(
      r?.unit_id ??
        r?.booking?.unit_id ??
        r?.booking?.payload?.unit?.value ??
        r?.unit?.id ??
        r?.unit?.value ??
        ""
    );

  const resolveParkingId = (r: any) =>
    String(
      r?.parking_id ??
        r?.booking?.parking_id ??
        r?.booking?.payload?.parking?.value ??
        r?.parking?.id ??
        r?.parking?.value ??
        ""
    );

  const rowMatchesNavigationState = (r: any) => {
    const targetBookingId = String(
      navigationState?.bookingId ??
        navigationState?.booking_id ??
        navigationState?.unitSaleId ??
        navigationState?.saleId ??
        ""
    );
    if (targetBookingId && resolveSaleId(r) === targetBookingId) return true;

    const targetUnitId = String(navigationState?.unitId ?? "");
    const targetUnitNo = String(navigationState?.unitNo ?? "").toLowerCase();
    const targetCustomerId = String(navigationState?.customerId ?? "");
    const targetMobile = String(navigationState?.customerMobile ?? "").toLowerCase();
    const isParking = String(navigationState?.unitType ?? "").toLowerCase() === "parking";

    const rowUnitId = isParking ? resolveParkingId(r) : resolveUnitId(r);
    const unitText = [
      r?.unit_label,
      r?.parking_label,
      r?.booking?.unit_label,
      r?.booking?.parking_label,
      r?.booking?.flat_label,
      r?.booking?.payload?.unit?.label,
      r?.booking?.payload?.parking?.label,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    const rowCustomerId = String(r?.customer_id ?? r?.booking?.customer_id ?? r?.customer?.id ?? "");
    const rowMobile = String(
      r?.customer_mobile ??
        r?.mobile ??
        r?.customer?.mobile ??
        r?.booking?.customer_mobile ??
        r?.booking?.payload?.customer?.label_2 ??
        ""
    ).toLowerCase();

    if (targetUnitId && rowUnitId && rowUnitId === targetUnitId) return true;
    if (targetUnitNo && unitText.includes(targetUnitNo)) return true;
    if (!targetUnitId && !targetUnitNo && targetCustomerId && rowCustomerId && rowCustomerId === targetCustomerId) {
      return true;
    }
    if (!targetUnitId && !targetUnitNo && targetMobile && rowMobile && rowMobile.includes(targetMobile)) {
      return true;
    }

    return false;
  };

  const unitSaleOptions = useMemo(() => {
    const rows = unitSalePayments?.ddlRows ?? [];
    const options: { id: string; name: string }[] = [{ id: "", name: "Select Unit Sale" }];

    rows.forEach((r: any) => {
      const saleId = resolveSaleId(r);
      if (!saleId) return;
      const customer =
        r?.customer_name ||
        r?.customer?.name ||
        r?.booking?.customer_name ||
        r?.booking?.payload?.customer?.label ||
        "Unknown Customer";
      const unit =
        r?.unit_label ||
        r?.booking?.unit_label ||
        r?.booking?.flat_label ||
        r?.booking?.payload?.unit?.label ||
        "Unknown Unit";
      const parking =
        r?.parking_label ||
        r?.booking?.parking_label ||
        r?.booking?.payload?.parking?.label ||
        "No Parking";
      options.push({
        id: saleId,
        name: `Sale #${saleId} - ${customer} (${unit}, ${parking})`,
      });
    });

    if (form.booking_id && !options.some((option) => option.id === String(form.booking_id))) {
      options.push({
        id: String(form.booking_id),
        name: `Sale #${form.booking_id} - Selected from layout`,
      });
    }

    return options;
  }, [form.booking_id, unitSalePayments?.ddlRows]);

  useEffect(() => {
    dispatch(getCoal3ByCoal4(2));
  }, [dispatch]);

  useEffect(() => {
    if (Array.isArray(coal3?.coal4)) {
      setDdlBankList(coal3.coal4 || []);
    }
  }, [coal3]);

  const loadUnitSaleOptions = async (q = "") => {
    try {
      const res = await dispatch(
        unitSalePaymentsDdl({ q: q || undefined, page: 1, perPage: 50, per_page: 50 })
      ).unwrap();

      const rows = Array.isArray(res?.rows) ? res.rows : [];

      if (!prefillApplied && Object.keys(navigationState).length > 0) {
        const matchedRow = rows.find(rowMatchesNavigationState);
        const id = matchedRow ? resolveSaleId(matchedRow) : String(
          navigationState?.bookingId ??
            navigationState?.booking_id ??
            navigationState?.unitSaleId ??
            navigationState?.saleId ??
            ""
        );

        if (id) {
          setField("booking_id", id);
          setField("payment_type", "INSTALLMENT");
          if (navigationState?.dueAmount !== undefined && navigationState?.dueAmount !== null) {
            setField("amount", String(navigationState.dueAmount));
          }
          setCustomerSearch(
            navigationState?.customerMobile ??
              navigationState?.customerName ??
              navigationState?.unitNo ??
              ""
          );
          setPrefillApplied(true);
          loadSaleSummary(id);
          return;
        }
      }

      // If only one result is returned, auto-select it and load summary.
      if (rows.length === 1) {
        const id = resolveSaleId(rows[0]);
        if (id) {
          setField("booking_id", id);
          if (Object.keys(navigationState).length > 0) {
            setField("payment_type", "INSTALLMENT");
            setCustomerSearch(
              navigationState?.customerMobile ??
                navigationState?.customerName ??
                navigationState?.unitNo ??
                ""
            );
            setPrefillApplied(true);
          }
          loadSaleSummary(id);
          return;
        }
      }

      // Keep current selection if still present; otherwise clear stale selection.
      if (form.booking_id) {
        const exists = rows.some((r: any) => resolveSaleId(r) === String(form.booking_id));
        if (!exists) {
          setField("booking_id", "");
          setSaleSummary(null);
        } else {
          loadSaleSummary(String(form.booking_id));
        }
      }
    } catch (e: any) {
      toast.error(errMsg(e, t('reUi.failedLoadSaleList')));
    }
  };

  const loadSaleSummary = async (saleId: string) => {
    if (!saleId) {
      setSaleSummary(null);
      return;
    }
    try {
      setSummaryLoading(true);
      let res: any;
      try {
        res = await httpService.get(`/real-estate/unit-sale/summary/${saleId}`);
      } catch {
        res = await httpService.get(`/unit-sale/summary/${saleId}`);
      }
      const summary = res?.data?.data ?? null;
      setSaleSummary(summary);
      const dueAmount = summary?.amounts?.due_amount;
      if (dueAmount !== undefined && dueAmount !== null) {
        setField("amount", String(dueAmount));
      }
    } catch (e: any) {
      setSaleSummary(null);
      toast.error(errMsg(e, t('reUi.failedLoadSaleSummary')));
    } finally {
      setSummaryLoading(false);
    }
  };

  useEffect(() => {
    const initialSearch =
      navigationState?.bookingId ??
      navigationState?.booking_id ??
      navigationState?.unitSaleId ??
      navigationState?.saleId ??
      navigationState?.customerMobile ??
      navigationState?.customerName ??
      navigationState?.unitNo ??
      "";
    loadUnitSaleOptions(String(initialSearch));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bankAccountOptions = useMemo(
    () => [
      { id: "", name: "Select Bank Account" },
      ...((ddlBankList ?? []).map((item: any) => ({
        id: String(item?.id ?? ""),
        name: item?.name ?? item?.label ?? "Unnamed Account",
      })) as any[]),
    ],
    [ddlBankList]
  );

  const setField = (name: keyof FormState, value: string) => {
    setForm((prev) => {
      const next = { ...prev, [name]: value };

      if (name === "payment_mode") {
        // Keep form data consistent when mode changes.
        if (value !== "CHEQUE") {
          next.cheque_collect_status = "";
          next.cheque_deposit_due_date = "";
          next.cheque_collect_date = "";
          next.cheque_bounce_date = "";
          next.cheque_return_reason = "";
          next.bank_name = "";
          next.branch_name = "";
        }
        if (!["CHEQUE", "BANK_TRANSFER"].includes(value)) {
          next.coal4_id = "";
          next.status = "CONFIRMED";
        }
      }

      if (name === "cheque_collect_status" && !["BOUNCED", "CANCELLED"].includes(value)) {
        next.cheque_bounce_date = "";
        next.cheque_return_reason = "";
      }

      return next;
    });
  };

  // settings can still be loading on first render, so the initial state above
  // may have fallen back to today. Correct it once trx_dt arrives, unless the
  // user has already chosen a date themselves.
  useEffect(() => {
    if (paymentDateTouched) return;

    const iso = trxDateToIso(trxDt);
    if (!iso) return;

    setForm((prev) => (prev.payment_date === iso ? prev : { ...prev, payment_date: iso }));
    setPaymentDateObj(trxDateToDate(trxDt));
  }, [trxDt, paymentDateTouched]);

  const pretty = (v?: string) =>
    v ? v.toString().replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : "-";

  const resetForm = () => {
    setForm({ ...initialForm, payment_date: defaultPaymentDate });
    setPaymentDateTouched(false);
    setPaymentDateObj(defaultPaymentDateObj);
    setChequeDueDateObj(null);
    setChequeCollectDateObj(null);
    setChequeBounceDateObj(null);
  };

  const validate = () => {
    if (!form.booking_id) {
      toast.warning(t('reUi.selectCustomerAndSale'));
      return false;
    }

    if (!form.payment_date) {
      toast.warning(t('reUi.paymentDateRequired'));
      return false;
    }

    if (!form.payment_mode) {
      toast.warning(t('reUi.paymentModeRequired'));
      return false;
    }

    if (!form.payment_type) {
      toast.warning(t('reUi.paymentTypeRequired'));
      return false;
    }

    if (form.amount === "" || form.amount === null || form.amount === undefined) {
      toast.warning(t('reUi.amountRequired'));
      return false;
    }

    const amountNum = Number(form.amount);
    if (Number.isNaN(amountNum) || amountNum <= 0) {
      toast.warning(t('reUi.amountPositive'));
      return false;
    }

    if (needsBankReceivedAccount && !form.coal4_id) {
      toast.warning(t('reUi.bankAccountRequired'));
      return false;
    }

    if (isCheque) {
      if (!form.reference_no) {
        toast.warning(t('reUi.chequeRefRequired'));
        return false;
      }
      if (!form.bank_name) {
        toast.warning(t('reUi.bankNameRequired'));
        return false;
      }
      if (!form.cheque_collect_status) {
        toast.warning(t('reUi.chequeStatusRequired'));
        return false;
      }
      if (isChequeBouncedOrCancelled) {
        if (!form.cheque_bounce_date) {
          toast.warning(t('reUi.chequeBounceDateRequired'));
          return false;
        }
        if (!form.cheque_return_reason?.trim()) {
          toast.warning(t('reUi.chequeReturnReasonRequired'));
          return false;
        }
      }
    }

    return true;
  };

  // One payment per click: Enter or a second click while the first is still
  // on the wire would otherwise post the money twice.
  const submittingRef = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (submittingRef.current) return;
    if (!validate()) return;

    const payload = {
      booking_id: Number(form.booking_id),
      receipt_no: form.receipt_no || undefined,
      payment_date: form.payment_date,
      amount: Number(form.amount),
      payment_type: form.payment_type,
      payment_mode: form.payment_mode,
      reference_no: form.reference_no || undefined,
      bank_name: form.bank_name || undefined,
      branch_name: form.branch_name || undefined,
      coal4_id: needsBankReceivedAccount ? (form.coal4_id ? Number(form.coal4_id) : null) : null,
      cheque_collect_status: isCheque ? form.cheque_collect_status || undefined : undefined,
      cheque_deposit_due_date: isCheque ? form.cheque_deposit_due_date || undefined : undefined,
      cheque_collect_date: isCheque ? form.cheque_collect_date || undefined : undefined,
      cheque_bounce_date:
        isCheque && isChequeBouncedOrCancelled ? form.cheque_bounce_date || undefined : undefined,
      cheque_return_reason:
        isCheque && isChequeBouncedOrCancelled
          ? form.cheque_return_reason || undefined
          : undefined,
      status: canEditEntryStatus ? form.status || undefined : "CONFIRMED",
    };

    try {
      submittingRef.current = true;
      setIsSubmitting(true);
      const res = await dispatch(unitSalePaymentCreate(payload)).unwrap();
      toast.success(res?.message || t('reUi.paymentSaved'));
      resetForm();
      setSaleSummary(null);
      // navigate(LIST_PATH);
    } catch (e: any) {
      toast.error(errMsg(e, t('reUi.paymentSaveFailed')));
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <HelmetTitle title={t('reUi.receivedEntry')} />

      <form
        onSubmit={handleSubmit}
      >
        <div className="flex flex-wrap gap-2 items-center justify-between mb-3">
          <div>
            <h2 className="text-lg font-semibold">{t('reUi.receivedEntry')}</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {t('reUi.fillPaymentDetails')}
            </p>
          </div>

          <div className="flex gap-2">
            <ButtonLoading
              onClick={(e: any) => {
                e?.preventDefault?.();
                resetForm();
              }}
              buttonLoading={false}
              label={t('uiLabel.Reset')}
              className=""
            />
            <ButtonLoading
              onClick={() => navigate(LIST_PATH)}
              buttonLoading={false}
              label={t('uiLabel.Back')}
              className="whitespace-nowrap text-center mr-0"
              icon={<FiArrowLeft className="text-lg mr-2" />}
            />
          </div>
        </div>

        <div className={`${CARD} rounded p-3 mb-3`}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <DropdownCommon
                id="booking_id"
                name="booking_id"
                label={t('uiLabel.Unit Sale ID')}
                value={form.booking_id || ""}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                  const id = e.target.value;
                  setField("booking_id", id);
                  loadSaleSummary(id);
                }}
                className="h-[2.1rem] bg-transparent"
                data={unitSaleOptions}
              />
            </div>
            <div>
              <InputElement
 id="customer_search"
 name="customer_search"
 label={t('uiLabel.Customer / Mobile')}
 placeholder={t('uiLabel.Type customer name or mobile')}
 className=""
 value={customerSearch}
 onChange={(e: any) => setCustomerSearch(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <ButtonLoading
                onClick={(e: any) => {
                  e?.preventDefault?.();
                  loadUnitSaleOptions(customerSearch);
                }}
                buttonLoading={saleOptionsLoading}
                label={t('uiLabel.Load Sale Info')}
                className="w-full"
                icon={<FiSearch className="text-lg mr-2" />}
              />
            </div>
          </div>
        </div>

        <div className={`${CARD} rounded p-3 mb-3`}>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-sm">
            <div className="rounded border border-[rgb(var(--c-border))] p-2">
              <div className="text-xs text-gray-500">{t('uiLabel.Receipt No')}</div>
              <div className="font-medium">{form.receipt_no || "-"}</div>
            </div>
            <div className="rounded border border-[rgb(var(--c-border))] p-2">
              <div className="text-xs text-gray-500">{t('uiLabel.Booking')}</div>
              <div className="font-medium">
                {summaryLoading ? "Loading..." : saleSummary?.booking?.unit_label || ""}
              </div>
              <div className="text-xs text-gray-500">
                {summaryLoading ? "..." : saleSummary?.booking?.parking_label || ""}
              </div>
            </div>
            <div className="rounded border border-[rgb(var(--c-border))] p-2">
              <div className="text-xs text-gray-500">{t('uiLabel.Customer')}</div>
              <div className="font-medium">
                {summaryLoading ? "Loading..." : saleSummary?.customer?.name || "-"}
              </div>
              <div className="text-xs text-gray-500">
                {summaryLoading ? "..." : formatMobile(saleSummary?.customer?.mobile, mobileFormat) || "-"}
              </div>
            </div>
            <div className="rounded border border-[rgb(var(--c-border))] p-2">
              <div className="text-xs text-gray-500">{t('reUi.issuedAmount')}</div>
              <div className="font-medium">
                {saleSummary?.amounts?.due_amount !== undefined &&
                  saleSummary?.amounts?.due_amount !== null
                  ? thousandSeparator(Number(saleSummary.amounts.due_amount || 0))
                  : form.amount !== ""
                    ? thousandSeparator(Number(form.amount || 0))
                    : "-"}
              </div>
            </div>
          </div>
        </div>

        <div className={`${CARD} rounded p-3`}>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 border-b border-[rgb(var(--c-border))] pb-3 mb-3">
            <div className="w-full">
              <label className="dark:text-[rgb(var(--c-text))] text-left text-sm text-gray-900 block mb-1">
                {t('uiLabel.Payment Date')}
              </label>
              <InputDatePicker
 className="font-medium text-sm w-full "
 selectedDate={paymentDateObj}
 setSelectedDate={(d: Date | null) => {
                  setPaymentDateTouched(true);
                  setPaymentDateObj(d);
                  setField("payment_date", d ? dayjs(d).format("YYYY-MM-DD") : "");
                }}
                setCurrentDate={(d: Date | null) => {
                  setPaymentDateTouched(true);
                  setPaymentDateObj(d);
                  setField("payment_date", d ? dayjs(d).format("YYYY-MM-DD") : "");
                }}
              />
            </div>

            <DropdownCommon
              id="payment_mode"
              name="payment_mode"
              label={t('uiLabel.Payment Mode')}
              value={form.payment_mode}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                setField("payment_mode", e.target.value)
              }
              className="h-[2.1rem] bg-transparent"
              data={PAYMENT_MODES}
            />

            <DropdownCommon
              id="payment_type"
              name="payment_type"
              label={t('uiLabel.Payment For')}
              value={form.payment_type}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                setField("payment_type", e.target.value)
              }
              className="h-[2.1rem] bg-transparent"
              data={PAYMENT_TYPES}
            />

            <div>
              <InputElement
 id="amount"
 name="amount"
 label={t('uiLabel.Amount')}
 type="number"
 placeholder={t('reUi.enterAmount')}
 className=""
 value={form.amount as any}
 onChange={(e: any) => setField("amount", e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">


            <DropdownCommon
              id="status"
              name="status"
              label={t('uiLabel.Entry Status')}
              value={canEditEntryStatus ? form.status : "CONFIRMED"}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                if (!canEditEntryStatus) return;
                setField("status", e.target.value);
              }}
              className="h-[2.1rem] bg-transparent"
              data={ENTRY_STATUSES}
            />

            <div>
              <InputElement
 id="receipt_no"
 name="receipt_no"
 label={t('uiLabel.Receipt No')}
 placeholder={t('uiLabel.Receipt No')}
 className=""
 value={form.receipt_no}
 onChange={(e: any) => setField("receipt_no", e.target.value)}
              />
            </div>

            <div>
              <InputElement
 id="reference_no"
 name="reference_no"
 label={isCheque ? "Cheque No" : "Reference No"}
 placeholder={isCheque ? "Cheque No" : "Reference No"}
 className=""
 value={form.reference_no}
 onChange={(e: any) => setField("reference_no", e.target.value)}
              />
            </div>
            {isCheque ? (
              <>
                <div>
                  <InputElement
 id="bank_name"
 name="bank_name"
 label={t('uiLabel.Bank Name')}
 placeholder={t('reUi.enterBankName')}
 className=""
 value={form.bank_name}
 onChange={(e: any) => setField("bank_name", e.target.value)}
                  />
                </div>

                <div>
                  <InputElement
 id="branch_name"
 name="branch_name"
 label={t('uiLabel.Branch Name')}
 placeholder={t('reUi.enterBranchName')}
 className=""
 value={form.branch_name}
 onChange={(e: any) => setField("branch_name", e.target.value)}
                  />
                </div>

              </>
            ) : null}

          </div>

          {isCheque ? (
            <div className="mt-4 border-t border-[rgb(var(--c-border))] pt-3">
              <h3 className="dark:text-[rgb(var(--c-text))] text-left text-sm text-gray-900 font-semibold mb-2">
                {t('uiLabel.Cheque Deposit Information')}
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <DropdownCommon
                  id="cheque_collect_status"
                  name="cheque_collect_status"
                  label={t('uiLabel.Cheque Status')}
                  value={form.cheque_collect_status}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                    setField("cheque_collect_status", e.target.value)
                  }
                  className="bg-transparent"
                  data={CHEQUE_STATUSES}
                />
                {needsBankReceivedAccount ? (
                  <DropdownCommon
                    id="coal4_id"
                    name="coal4_id"
                    label={t('uiLabel.Bank Received Account')}
                    value={form.coal4_id}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                      setField("coal4_id", e.target.value)
                    }
                    className="bg-transparent"
                    data={bankAccountOptions}
                  />
                ) : null}

                <div className="w-full">
                  <label className="dark:text-[rgb(var(--c-text))] text-left text-sm text-gray-900 block mb-1">
                    {t('uiLabel.Cheque Deposit Due Date')}
                  </label>
                  <InputDatePicker
 className="font-medium text-sm w-full "
 selectedDate={chequeDueDateObj}
 setSelectedDate={(d: Date | null) => {
                      setChequeDueDateObj(d);
                      setField("cheque_deposit_due_date", d ? dayjs(d).format("YYYY-MM-DD") : "");
                    }}
                    setCurrentDate={(d: Date | null) => {
                      setChequeDueDateObj(d);
                      setField("cheque_deposit_due_date", d ? dayjs(d).format("YYYY-MM-DD") : "");
                    }}
                  />
                </div>

                <div className="w-full">
                  <label className="dark:text-[rgb(var(--c-text))] text-left text-sm text-gray-900 block mb-1">
                    {t('uiLabel.Cheque Collect Date')}
                  </label>
                  <InputDatePicker
 className="font-medium text-sm w-full "
 selectedDate={chequeCollectDateObj}
 setSelectedDate={(d: Date | null) => {
                      setChequeCollectDateObj(d);
                      setField("cheque_collect_date", d ? dayjs(d).format("YYYY-MM-DD") : "");
                    }}
                    setCurrentDate={(d: Date | null) => {
                      setChequeCollectDateObj(d);
                      setField("cheque_collect_date", d ? dayjs(d).format("YYYY-MM-DD") : "");
                    }}
                  />
                </div>
              </div>

              {isChequeBouncedOrCancelled ? (
                <div className="mt-3 grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div className="w-full col-span-1">
                    <label className="dark:text-[rgb(var(--c-text))] text-left text-sm text-gray-900 block mb-1">
                      {t('uiLabel.Cheque Bounce / Return Date')}
                    </label>
                    <InputDatePicker
 className="font-medium text-sm w-full "
 selectedDate={chequeBounceDateObj}
 setSelectedDate={(d: Date | null) => {
                        setChequeBounceDateObj(d);
                        setField("cheque_bounce_date", d ? dayjs(d).format("YYYY-MM-DD") : "");
                      }}
                      setCurrentDate={(d: Date | null) => {
                        setChequeBounceDateObj(d);
                        setField("cheque_bounce_date", d ? dayjs(d).format("YYYY-MM-DD") : "");
                      }}
                    />
                  </div>

                  <div className="w-full md:col-span-3">
                    <InputElement
 id="cheque_return_reason"
 name="cheque_return_reason"
 label={t('uiLabel.Cheque Return Reason')}
 placeholder={t('reUi.enterReturnReason')}
 className=""
 value={form.cheque_return_reason}
 onChange={(e: any) => setField("cheque_return_reason", e.target.value)}
                    />
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2 mt-4">
            <ButtonLoading
              type="submit"
              onClick={() => { }}
              buttonLoading={isSubmitting}
              label={t('uiLabel.Save')}
              className=""
              icon={<FiSave className="text-lg mr-2" />}
            />

            <ButtonLoading
              onClick={() => navigate(LIST_PATH)}
              buttonLoading={false}
              label={t('uiLabel.Cancel')}
              className="whitespace-nowrap text-center mr-0"
              icon={<FiArrowLeft className="text-lg mr-2" />}
            />
          </div>
        </div>
      </form>
    </>
  );
}



// {
//     "booking_id": 23,
//     "receipt_no": "31313131331",
//     "payment_date": "2026-03-05",
//     "amount": 32131313,
//     "payment_type": "BOOKING",
//     "payment_mode": "CHEQUE",
//     "reference_no": "31313131313",
//     "bank_name": "313131313",
//     "branch_name": "313131",
//     "coal4_id": 49,
//     "cheque_collect_status": "PENDING",
//     "cheque_deposit_due_date": "2026-03-07",
//     "status": "PENDING"
// }
