import { CARD } from '../../../../theme/surfaceStyles';
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiArrowLeft, FiSave } from "react-icons/fi";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import dayjs from "dayjs";

import HelmetTitle from "../../../utils/others/HelmetTitle";
import Loader from "../../../../common/Loader";
import InputElement from "../../../utils/fields/InputElement";
import DropdownCommon from "../../../utils/utils-functions/DropdownCommon";
import { ButtonLoading } from "../../../../pages/UiElements/CustomButtons";
import InputDatePicker from "../../../utils/fields/DatePicker";
import thousandSeparator from "../../../utils/utils-functions/thousandSeparator";
import { unitSalePaymentEdit, unitSalePaymentUpdate } from "./unitSalePaymentsSlice";
import { getCoal3ByCoal4 } from "../../chartofaccounts/levelthree/coal3Sliders";
import { CHEQUE_STATUSES, ENTRY_STATUSES, PAYMENT_MODES, PAYMENT_TYPES } from "./checkContents";

/* ================= CONSTANTS ================= */

const LIST_PATH = "/admin/unit-payment-list"; // ✅ change here only if your actual list route differs

/* ================= TYPES ================= */

type FormState = {
  id?: number;
  branch_id?: number | string;
  booking_id?: number | string;

  receipt_no: string;
  payment_date: string; // YYYY-MM-DD
  amount: string | number;

  payment_type: string;
  payment_mode: string;

  reference_no: string;
  bank_name: string;
  branch_name: string;

  // receiver account for cheque + bank transfer
  coal4_id: string;

  cheque_collect_status: string;
  cheque_deposit_due_date: string;
  cheque_collect_date: string;

  // ✅ NEW
  cheque_bounce_date: string;
  cheque_return_reason: string;

  status: string;
};

type BookingPreview = {
  unitLabel?: string;
  parkingLabel?: string;
  customerLabel?: string;
  customerLabel2?: string;
};

const initialForm: FormState = {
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

  // ✅ NEW
  cheque_bounce_date: "",
  cheque_return_reason: "",

  status: "PENDING",
};

/* ================= HELPERS ================= */

// Laravel serialises a date cast as an ISO UTC instant for a Dhaka-midnight
// calendar date (…T18:00:00Z), so slicing the first 10 chars reads the day
// before and rewrites it a day early on the next save. Parse and format in the
// local zone to recover the date that was actually stored.
const toYmd = (v?: string | null): string => {
  if (!v) return "";

  const d = dayjs(v);
  return d.isValid() ? d.format("YYYY-MM-DD") : "";
};

// build local Date from YYYY-MM-DD (prevents timezone shifting)
const ymdToDateOrNull = (v?: string | null): Date | null => {
  if (!v) return null;
  const ymd = toYmd(v);
  if (!ymd) return null;

  const parts = ymd.split("-");
  if (parts.length !== 3) return null;

  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);

  if (!y || !m || !d) return null;

  return new Date(y, m - 1, d);
};

const dash = (v: any) => (v === null || v === undefined || v === "" ? "-" : v);

const getBookingPreview = (r: any): BookingPreview => {
  const payload = r?.booking?.payload || {};
  const booking = r?.booking || {};

  return {
    unitLabel:
      payload?.unit?.label ||
      (booking?.unit_id ? `Unit ID: ${booking.unit_id}` : undefined),

    parkingLabel:
      payload?.parking?.label ||
      (booking?.parking_id ? `Parking ID: ${booking.parking_id}` : undefined),

    customerLabel:
      payload?.customer?.label ||
      (booking?.customer_id ? `Customer ID: ${booking.customer_id}` : undefined),

    customerLabel2: payload?.customer?.label_2 || undefined,
  };
};

/* ================= COMPONENT ================= */

export default function UnitSalePaymentEdit() {
  const { t } = useTranslation();
  const coal3 = useSelector((s: any) => s.coal3);
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const [isPageLoading, setIsPageLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [form, setForm] = useState<FormState>(initialForm);
  const [bookingPreview, setBookingPreview] = useState<BookingPreview>({});

  // DatePicker state
  const [paymentDateObj, setPaymentDateObj] = useState<Date | null>(null);
  const [chequeDueDateObj, setChequeDueDateObj] = useState<Date | null>(null);
  const [chequeCollectDateObj, setChequeCollectDateObj] = useState<Date | null>(null);
  const [chequeBounceDateObj, setChequeBounceDateObj] = useState<Date | null>(null); // ✅ NEW

  const [ddlBankList, setDdlBankList] = useState<any[]>([]);

  const isCheque = useMemo(() => form.payment_mode === "CHEQUE", [form.payment_mode]);

  // ✅ Bank Received Account required for both CHEQUE and BANK_TRANSFER
  const needsBankReceivedAccount = useMemo(
    () => ["CHEQUE", "BANK_TRANSFER"].includes(form.payment_mode),
    [form.payment_mode]
  );

  // ✅ Cheque Details section shown for both CHEQUE and BANK_TRANSFER
  const showChequeDetails = useMemo(
    () => ["CHEQUE", "BANK_TRANSFER"].includes(form.payment_mode),
    [form.payment_mode]
  );

  // ✅ NEW
  const isChequeBouncedOrCancelled = useMemo(
    () =>
      showChequeDetails &&
      ["BOUNCED", "CANCELLED"].includes(form.cheque_collect_status || ""),
    [showChequeDetails, form.cheque_collect_status]
  );

  const setField = (name: keyof FormState, value: any) => {
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  useEffect(() => {
    dispatch(getCoal3ByCoal4(2));
  }, [dispatch]);

  useEffect(() => {
    if (Array.isArray(coal3?.coal4)) {
      setDdlBankList(coal3?.coal4 || []);
    }
  }, [coal3]);

  const loadSingle = async () => {
    if (!id) {
      toast.error(t('reUi.invalidPaymentId'));
      navigate(-1);
      return;
    }

    try {
      setIsPageLoading(true);

      const result = await dispatch(unitSalePaymentEdit({ id })).unwrap();
      const r = result?.row;

      const nextForm: FormState = {
        id: r?.id,
        branch_id: r?.branch_id,
        booking_id: r?.booking_id,

        receipt_no: r?.receipt_no ?? "",
        payment_date: toYmd(r?.payment_date) || dayjs().format("YYYY-MM-DD"),
        amount: r?.amount ?? "",

        payment_type: r?.payment_type ?? "",
        payment_mode: r?.payment_mode ?? "",

        reference_no: r?.reference_no ?? "",
        bank_name: r?.bank_name ?? "",
        branch_name: r?.branch_name ?? "",

        // ✅ normalize to string for dropdown value
        coal4_id: r?.coal4_id !== null && r?.coal4_id !== undefined ? String(r.coal4_id) : "",

        // NOT_APPLICABLE is the server's own word for "this payment has no
        // cheque to follow" -- a bank transfer's money is in the bank already.
        // It is not one of the five statuses the dropdown offers, so loading it
        // verbatim left the box blank and the form un-saveable. Left blank it
        // means the same thing, and the server keeps the stored value when
        // nothing is sent.
        cheque_collect_status:
          r?.cheque_collect_status === "NOT_APPLICABLE"
            ? ""
            : r?.cheque_collect_status ?? "",
        cheque_deposit_due_date: toYmd(r?.cheque_deposit_due_date),
        cheque_collect_date: toYmd(r?.cheque_collect_date),

        // ✅ NEW
        cheque_bounce_date: toYmd(r?.cheque_bounce_date),
        cheque_return_reason: r?.cheque_return_reason ?? "",

        status: r?.status ?? "PENDING",
      };

      setForm(nextForm);

      setPaymentDateObj(ymdToDateOrNull(nextForm.payment_date));
      setChequeDueDateObj(ymdToDateOrNull(nextForm.cheque_deposit_due_date));
      setChequeCollectDateObj(ymdToDateOrNull(nextForm.cheque_collect_date));
      setChequeBounceDateObj(ymdToDateOrNull(nextForm.cheque_bounce_date)); // ✅ NEW

      setBookingPreview(getBookingPreview(r));
    } catch (e: any) {
      toast.error(e?.response?.data?.message || e?.message || t('reUi.paymentLoadFailed'));
    } finally {
      setIsPageLoading(false);
    }
  };

  useEffect(() => {
    loadSingle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Cheque / Bank Transfer mode off হলে cheque-only fields clear
  useEffect(() => {
    if (!showChequeDetails) {
      setForm((prev) => ({
        ...prev,
        cheque_collect_status: "",
        cheque_deposit_due_date: "",
        cheque_collect_date: "",
        // ✅ NEW
        cheque_bounce_date: "",
        cheque_return_reason: "",
      }));
      setChequeDueDateObj(null);
      setChequeCollectDateObj(null);
      setChequeBounceDateObj(null); // ✅ NEW
    }
  }, [showChequeDetails]);

  // ✅ NEW: Bounce/Cancelled না হলে bounce fields clear
  useEffect(() => {
    if (!isChequeBouncedOrCancelled) {
      setForm((prev) => ({
        ...prev,
        cheque_bounce_date: "",
        cheque_return_reason: "",
      }));
      setChequeBounceDateObj(null);
    }
  }, [isChequeBouncedOrCancelled]);

  // ✅ Bank received account not needed হলে clear করে দিচ্ছি
  useEffect(() => {
    if (!needsBankReceivedAccount) {
      setForm((prev) => ({
        ...prev,
        coal4_id: "",
      }));
    }
  }, [needsBankReceivedAccount]);

  const validate = () => {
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

    // ✅ cheque + bank transfer both require receiver bank account
    // if (needsBankReceivedAccount && !form.coal4_id) {
    //   toast.warning("Bank received account is required");
    //   return false;
    // }

    // ✅ same cheque rules apply to CHEQUE and BANK_TRANSFER
    if (showChequeDetails) {
      if (!form.reference_no) {
        toast.warning(t('reUi.chequeRefRequired'));
        return false;
      }
      if (!form.bank_name) {
        toast.warning(t('reUi.bankNameRequired'));
        return false;
      }
      // A bank transfer has no cheque to track, so its status is the server's
      // NOT_APPLICABLE and demanding one here only walled the form off.
      if (isCheque && !form.cheque_collect_status) {
        toast.warning(t('reUi.chequeStatusRequired'));
        return false;
      }

      // ✅ NEW
      if (["BOUNCED", "CANCELLED"].includes(form.cheque_collect_status)) {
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

  // Enter or a second click while the update is on the wire must not send it twice.
  const submittingRef = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (submittingRef.current) return;

    if (!id) {
      toast.error(t('reUi.invalidPaymentId'));
      return;
    }

    if (!validate()) return;

    try {
      submittingRef.current = true;
      setIsSubmitting(true);

      const payload = {
        id: Number(id),

        // backend required ids
        branch_id: form.branch_id,
        booking_id: form.booking_id,

        // editable fields
        receipt_no: form.receipt_no || undefined,
        payment_date: form.payment_date,
        amount: Number(form.amount),

        payment_type: form.payment_type,
        payment_mode: form.payment_mode,

        reference_no: form.reference_no || undefined,
        bank_name: form.bank_name || undefined,
        branch_name: form.branch_name || undefined,

        // ✅ send only when needed, normalize to number
        // coal4_id:
        //   needsBankReceivedAccount && form.coal4_id
        //     ? Number(form.coal4_id)
        //     : undefined,

        coal4_id: needsBankReceivedAccount ? (form.coal4_id ? Number(form.coal4_id) : null) : null,

        cheque_collect_status: showChequeDetails
          ? form.cheque_collect_status || undefined
          : undefined,
        cheque_deposit_due_date: showChequeDetails
          ? form.cheque_deposit_due_date || undefined
          : undefined,
        cheque_collect_date: showChequeDetails
          ? form.cheque_collect_date || undefined
          : undefined,

        // ✅ NEW
        cheque_bounce_date:
          showChequeDetails && isChequeBouncedOrCancelled
            ? form.cheque_bounce_date || undefined
            : undefined,
        cheque_return_reason:
          showChequeDetails && isChequeBouncedOrCancelled
            ? form.cheque_return_reason || undefined
            : undefined,

        status: form.status || undefined,
      };

      const res = await dispatch(unitSalePaymentUpdate(payload)).unwrap();

      toast.success(res?.message || t('reUi.paymentUpdated'));
      navigate(LIST_PATH);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || e?.message || t('reUi.paymentUpdateFailed'));
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleReload = () => {
    loadSingle();
  };

  const optionsWithAll = useMemo(
    () => [
      { id: "", name: "Select Bank Account" },
      ...((ddlBankList ?? []).map((item: any) => ({
        id: String(item?.id ?? ""),
        name: item?.name ?? item?.label ?? "Unnamed Account",
      })) as any[]),
    ],
    [ddlBankList]
  );

  return (
    <>
      <HelmetTitle title={t('uiLabel.Edit Unit Sale Payment')} />

      {isPageLoading ? <Loader /> : null}

      <form onSubmit={handleSubmit}>
        {/* Top bar */}
        <div className="flex flex-wrap gap-2 items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">{t('uiLabel.Edit Unit Sale Payment')}</h2>

          <div className="flex gap-2">
            <ButtonLoading
              onClick={(e: any) => {
                e?.preventDefault?.();
                handleReload();
              }}
              buttonLoading={false}
              label={t('uiLabel.Reload')}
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

        {/* Read-only summary */}
        <div className={`${CARD} rounded p-3 mb-3`}>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2 text-sm">
            <div>
              <div className="dark:text-[rgb(var(--c-text))] text-left text-sm text-gray-900">{t('uiLabel.Receipt No')}</div>
              <div className="font-medium">{dash(form.receipt_no)}</div>
            </div>

            <div>
              <div className="dark:text-[rgb(var(--c-text))] text-left text-sm text-gray-900">{t('uiLabel.Booking')}</div>
              <div className="font-medium">{dash(bookingPreview.unitLabel)}</div>
              <div className="text-xs dark:text-[rgb(var(--c-text))] text-left text-gray-900">
                {dash(bookingPreview.parkingLabel)}
              </div>
            </div>

            <div>
              <div className="dark:text-[rgb(var(--c-text))] text-left text-sm text-gray-900">{t('uiLabel.Customer')}</div>
              <div className="font-medium">{dash(bookingPreview.customerLabel)}</div>
              <div className="text-xs dark:text-[rgb(var(--c-text))] text-left text-gray-900">
                {dash(bookingPreview.customerLabel2)}
              </div>
            </div>

            <div>
              <div className="dark:text-[rgb(var(--c-text))] text-left text-sm text-gray-900">{t('reUi.issuedAmount')}</div>
              <div className="font-medium">
                {form.amount !== "" && form.amount !== null && form.amount !== undefined
                  ? thousandSeparator(Number(form.amount))
                  : "-"}
              </div>
            </div>
          </div>
        </div>

        {/* Main form */}
        <div className={`${CARD} rounded p-3`}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Payment Date */}
            <div className="w-full">
              <label className="dark:text-[rgb(var(--c-text))] text-left text-sm text-gray-900 block mb-1">
                {t('uiLabel.Payment Date')}
              </label>
              <InputDatePicker
 className="font-medium text-sm w-full "
 selectedDate={paymentDateObj}
 setSelectedDate={(d: Date | null) => {
                  setPaymentDateObj(d);
                  setField("payment_date", d ? dayjs(d).format("YYYY-MM-DD") : "");
                }}
                setCurrentDate={(d: Date | null) => {
                  setPaymentDateObj(d);
                  setField("payment_date", d ? dayjs(d).format("YYYY-MM-DD") : "");
                }}
              />
            </div>

            {/* Payment Mode */}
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

            {/* Payment Type */}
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

            {/* Amount */}
            <div>
              <InputElement
 id="amount"
 name="amount"
 label={t('uiLabel.Amount')}
 type="number"
 step="0.01"
 placeholder={t('reUi.enterAmount')}
 className=""
 value={form.amount as any}
 onChange={(e: any) => setField("amount", e.target.value)}
              />
            </div>

            {/* Status */}
            <DropdownCommon
              id="status"
              name="status"
              label={t('uiLabel.Entry Status')}
              value={form.status}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                setField("status", e.target.value)
              }
              className="h-[2.1rem] bg-transparent"
              data={ENTRY_STATUSES}
            />

            {/* Receipt No */}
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

            {/* Ref / Cheque No */}
            <div className="mt-1">
              <InputElement
 id="reference_no"
 name="reference_no"
 label={isCheque ? "Cheque No / Ref No" : "Reference No"}
 placeholder={t('uiLabel.Enter reference no')}
 className=""
 value={form.reference_no}
 onChange={(e: any) => setField("reference_no", e.target.value)}
              />
            </div>

            {/* Bank Name */}
            <div className="mt-1">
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

            {/* Branch Name */}
            <div className="mt-1">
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
          </div>

          {/* Cheque-specific fields (shown for CHEQUE and BANK_TRANSFER) */}
          {showChequeDetails ? (
            <div className="mt-4 border-t border-[rgb(var(--c-border))] pt-3">
              <h3 className="dark:text-[rgb(var(--c-text))] text-left text-sm text-gray-900 font-semibold">
                {t('uiLabel.Cheque Details')}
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
                <div>
                  {/* ✅ Bank Received Account (CHEQUE + BANK_TRANSFER) */}
                  {needsBankReceivedAccount ? (
                    <DropdownCommon
                      id="coal4_id"
                      name="coal4_id"
                      label={t('uiLabel.Bank Received Account')}
                      value={String(form.coal4_id || "")}
                      onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                        setField("coal4_id", e.target.value)
                      }
                      className="bg-transparent"
                      data={optionsWithAll}
                    />
                  ) : null}
                </div>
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

              {/* ✅ NEW: show only when BOUNCED / CANCELLED */}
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

          {/* Hidden ids (optional) */}
          <div className="hidden">
            <InputElement
              id="booking_id"
              name="booking_id"
              label={t('uiLabel.Booking ID')}
              value={String(form.booking_id ?? "")}
              onChange={() => { }}
            />
            <InputElement
              id="branch_id"
              name="branch_id"
              label={t('uiLabel.Branch ID')}
              value={String(form.branch_id ?? "")}
              onChange={() => { }}
            />
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap gap-2 mt-4">
            <ButtonLoading
              type="submit"
              onClick={() => { }}
              buttonLoading={isSubmitting}
              label={t('uiLabel.Update')}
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