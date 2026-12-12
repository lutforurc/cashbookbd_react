import { CARD, TABLE_HEAD } from '../../../../theme/surfaceStyles';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { toast } from 'react-toastify';
import { FiEdit2, FiRefreshCcw, FiSave, FiSearch, FiX } from 'react-icons/fi';
import { useReactToPrint } from 'react-to-print';

import { Button, ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import InstallmentStatementPrint from './InstallmentStatementPrint';
import { buildStatementPlan, type StatementPlan } from './installmentStatement';
import DocumentPrint from '../../../utils/print-designer/DocumentPrint';
import { normalizeTemplate } from '../../../utils/print-designer/printTemplate';
import { toInstallmentStatementData } from '../../../utils/print-designer/papers/realEstatePapers';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import InputDatePicker from '../../../utils/fields/DatePicker';
import InputElement from '../../../utils/fields/InputElement';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import ToggleSwitch from '../../../utils/utils-functions/ToggleSwitch';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import httpService from '../../../services/httpService';
import {
  API_CHART_OF_ACCOUNTS_DDL_L4_URL,
  API_PRINT_TEMPLATE_URL,
  API_INSTALLMENT_DETAILS_BY_ID_URL,
  API_UNIT_SALE_DDL_URL,
  API_UNIT_SALE_INSTALLMENT_CREATE_URL,
  API_UNIT_SALE_INSTALLMENT_UPDATE_URL,
  API_UNIT_SALE_SOLD_UNITS_URL,
  API_UNIT_SALE_SUMMARY_URL,
} from '../../../services/apiRoutes';
import { Input } from '../../../utils/fields/FormControls';
import { fieldClass } from '../../../../theme/fieldStyles';

dayjs.extend(customParseFormat);

type SaleOption = {
  id: string;
  name: string;
  customer_id?: number | string | null;
  receipt_no?: string | null;
};

type SaleSummary = {
  id: number;
  receipt_no?: string | null;
  booking?: {
    unit_label?: string | null;
    parking_label?: string | null;
    payload?: {
      customer?: {
        value?: number | string | null;
        label?: string | null;
        label_2?: string | null;
      };
    };
  };
  customer?: {
    id?: number | string | null;
    customer_id?: number | string | null;
    ledger_id?: number | string | null;
    name?: string | null;
    mobile?: string | null;
    /** Present on newer summaries; the sold-unit report is the fallback. */
    address?: string | null;
  };
  amounts?: {
    total_amount?: number;
    booking_amount?: number;
    downpayment_amount?: number;
    confirmed_booking_amount?: number;
    confirmed_downpayment_amount?: number;
    confirmed_received?: number;
    due_amount?: number;
  };
  meta?: {
    sale_date?: string | null;
    status?: number | string;
  };
};

type InstallmentRow = {
  id?: number | string | null;
  installment_id?: number | string | null;
  installment_no: number | string;
  due_date: string;
  amount: number;
  invoice_no?: string | null;
  early_payment_date?: string | null;
  early_payment_discount?: number;
  // Carried through for the printed statement; the on-screen editor ignores them.
  paid_amount?: number;
  due_amount?: number;
  status?: string | null;
  received_date?: string | null;
  payments?: any[];
};

type EditableInstallmentRow = InstallmentRow & {
  dueDateValue: Date | null;
  amountValue: string;
  earlyPaymentDateValue: Date | null;
  earlyDiscountValue: string;
};

const initialOptions: SaleOption[] = [{ id: '', name: 'Select Unit Sale' }];

const toNumber = (value: any) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const formatAmount = (value: any) => thousandSeparator(toNumber(value));

const normalizeMatchValue = (value: any) =>
  String(value ?? '')
    .trim()
    .toLowerCase();

/**
 * "Unit# ", "P# " and the like are added by the statement itself, so a label
 * that already carries one is stripped first instead of printed twice. The
 * number stays a string: a parking bay written "09" must keep its zero.
 */
const stripLabelPrefix = (value: any, pattern: RegExp) =>
  String(value ?? '')
    .trim()
    .replace(pattern, '')
    .trim();

const parseDisplayDate = (value: any) => {
  if (!value) return null;
  const parsed = dayjs(value, ['DD/MM/YYYY', 'YYYY-MM-DD'], true);
  if (parsed.isValid()) return parsed.toDate();
  const fallback = dayjs(value);
  return fallback.isValid() ? fallback.toDate() : null;
};

// The API sends DD/MM/YYYY. A bare dayjs(value) reads that month-first, which
// swaps day and month -- and Edit would then save the swapped date.
const toRowDate = (value: any) => {
  const parsed = parseDisplayDate(value);
  return parsed ? dayjs(parsed).format('DD/MM/YYYY') : value;
};

// Display only: rows keep DD/MM/YYYY, which parseDisplayDate reads back on edit.
const formatDueDate = (value: any) => {
  const parsed = parseDisplayDate(value);
  return parsed ? dayjs(parsed).format('DD/MM/YY') : value;
};

const sumInstallmentAmounts = (rows: InstallmentRow[]) =>
  rows.reduce((total, row) => total + toNumber(row.amount), 0);

const sortInstallmentRows = (rows: InstallmentRow[]) =>
  [...rows].sort((a, b) => {
    const aNo = Number(a.installment_no);
    const bNo = Number(b.installment_no);
    if (Number.isFinite(aNo) && Number.isFinite(bNo)) return aNo - bNo;
    return String(a.installment_no).localeCompare(String(b.installment_no));
  });

export default function RealEstateInstallmentCreate() {
  const { t } = useTranslation();
  const [saleOptions, setSaleOptions] = useState<SaleOption[]>(initialOptions);
  const [selectedSaleId, setSelectedSaleId] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [summary, setSummary] = useState<SaleSummary | null>(null);
  const [loadingSales, setLoadingSales] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [installmentsLoading, setInstallmentsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingInstallmentId, setUpdatingInstallmentId] = useState<string | null>(null);
  const [savedInstallments, setSavedInstallments] = useState<InstallmentRow[]>([]);
  const [savedInstallmentsLoaded, setSavedInstallmentsLoaded] = useState(false);
  const [editingInstallmentId, setEditingInstallmentId] = useState<string | null>(null);
  const [editingRow, setEditingRow] = useState<EditableInstallmentRow | null>(null);

  const [installmentAmount, setInstallmentAmount] = useState('');
  const [numberOfInstallments, setNumberOfInstallments] = useState('');
  const [startDate, setStartDate] = useState<Date | null>(dayjs().add(1, 'month').toDate());
  const [earlyPayment, setEarlyPayment] = useState(false);
  const [earlyDiscount, setEarlyDiscount] = useState('');
  const [earlyPaymentDate, setEarlyPaymentDate] = useState<Date | null>(null);

  const printRef = useRef<HTMLDivElement>(null);
  const [printFontSize, setPrintFontSize] = useState(8);
  const [statementPlan, setStatementPlan] = useState<StatementPlan | null>(null);
  const [statementLoading, setStatementLoading] = useState(false);

  const totalAmount = toNumber(summary?.amounts?.total_amount);
  const bookingAmount = Math.max(
    toNumber(summary?.amounts?.booking_amount),
    toNumber(summary?.amounts?.confirmed_booking_amount),
  );
  const downPaymentAmount = Math.max(
    toNumber(summary?.amounts?.downpayment_amount),
    toNumber(summary?.amounts?.confirmed_downpayment_amount),
  );
  const scheduleBaseAmount = Math.max(totalAmount - bookingAmount - downPaymentAmount, 0);

  const previewRows: InstallmentRow[] = useMemo(() => {
    const amount = toNumber(installmentAmount);
    const maxCount = Number(numberOfInstallments);
    if (!summary || !startDate || amount <= 0 || !Number.isFinite(maxCount) || maxCount <= 0) {
      return [];
    }

    const requiredCount = Math.ceil(scheduleBaseAmount / amount);
    const count = Math.min(maxCount, requiredCount);

    return Array.from({ length: count }, (_, index) => {
      const isLast = index + 1 === count;
      const paidBeforeLast = amount * index;
      const rowAmount = isLast ? Math.max(scheduleBaseAmount - paidBeforeLast, 0) : amount;

      return {
        installment_no: index + 1,
        due_date: dayjs(startDate).add(index, 'month').format('DD/MM/YYYY'),
        amount: rowAmount,
      };
    }).filter((row) => row.amount > 0);
  }, [installmentAmount, numberOfInstallments, scheduleBaseAmount, startDate, summary]);
  const hasSavedInstallments = savedInstallments.length > 0;
  const scheduleLocked = hasSavedInstallments && previewRows.length === 0;

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: 'Installment Statement',
    onAfterPrint: () => setStatementPlan(null),
  });
  // The branch's own Paper Layout, when it has saved one for this statement.
  const [designDoc, setDesignDoc] = useState<{ template: any; data: any } | null>(null);
  const designDocRef = useRef<HTMLDivElement>(null);
  const printDesignDoc = useReactToPrint({
    contentRef: designDocRef,
    documentTitle: 'Installment Statement',
    onAfterPrint: () => setDesignDoc(null),
  });
  useEffect(() => {
    if (!designDoc) return undefined;
    const timer = setTimeout(() => printDesignDoc(), 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [designDoc]);

  const handlePrintFontSizeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(event.target.value, 10);
    setPrintFontSize(Number.isFinite(value) && value > 0 ? value : 8);
  };

  /**
   * The buyer's address lives on the customer record. The summary sometimes
   * carries it; when it does not, the sold-unit report -- which is keyed by the
   * same customer -- is asked for it. A failure here prints a dash rather than
   * stopping the statement.
   */
  const resolveCustomerAddress = async (
    customerId: string | number | null,
    knownAddress?: string | null,
  ) => {
    const known = String(knownAddress ?? '').trim();
    if (known) return known;
    if (!customerId) return '';

    try {
      const response: any = await httpService.get(API_UNIT_SALE_SOLD_UNITS_URL, {
        params: { customer_id: customerId },
      });
      const payload = response?.data?.data?.data;
      const rows = Array.isArray(payload?.data) ? payload.data : [];
      const match = rows.find((row: any) => String(row?.customer_id) === String(customerId));
      return String(match?.customer_address ?? '').trim();
    } catch {
      return '';
    }
  };

  /**
   * The statement is built from the schedule already loaded for this sale, so
   * the printed rows can only ever be the selected customer's own plan.
   */
  const startPrintStatement = async () => {
    if (!hasSavedInstallments) {
      toast.info(t('reUi.loadSavedPlanFirst'));
      return;
    }

    const customerId = summary?.customer?.customer_id ?? summary?.customer?.id ?? null;
    const parkingLabel = String(summary?.booking?.parking_label ?? '').trim();

    setStatementLoading(true);

    try {
      const customerAddress = await resolveCustomerAddress(
        customerId,
        summary?.customer?.address,
      );

      const plan = buildStatementPlan({
        rows: savedInstallments,
        customerName: summary?.customer?.name,
        customerId,
        customerAddress,
        unitNo: stripLabelPrefix(summary?.booking?.unit_label, /^unit\s*#?\s*[:.-]?\s*/i),
        parkingNo:
          parkingLabel && parkingLabel !== '-'
            ? stripLabelPrefix(parkingLabel, /^p(?:arking)?\s*#?\s*[:.-]?\s*/i)
            : '',
        saleDate: summary?.meta?.sale_date,
      });

      let layout: any = null;
      try {
        const response = await httpService.get(`${API_PRINT_TEMPLATE_URL}/installment_statement`);
        layout = response?.data?.data?.data?.layout ?? null;
      } catch {
        layout = null;
      }

      if (layout) {
        setDesignDoc({
          template: normalizeTemplate(layout, 'installment_statement'),
          data: toInstallmentStatementData({ plan, planIndex: 1, planCount: 1 }),
        });
      } else {
        setStatementPlan(plan);
      }
    } finally {
      setStatementLoading(false);
    }
  };

  useEffect(() => {
    if (!statementPlan) return undefined;

    // Waiting for the commit (and the letterhead image) before handing the node
    // to react-to-print; printing in the click handler gets the previous DOM.
    const timer = setTimeout(() => handlePrint(), 250);
    return () => clearTimeout(timer);
  }, [statementPlan]);

  const loadUnitSaleOptions = async (q = '') => {
    try {
      setLoadingSales(true);
      const response: any = await httpService.get(API_UNIT_SALE_DDL_URL, {
        params: {
          q: q || undefined,
          page: 1,
          perPage: 50,
        },
      });
      const rows =
        response?.data?.data?.data?.data ??
        response?.data?.data?.data ??
        response?.data?.data?.rows ??
        response?.data?.data ??
        [];
      const options = Array.isArray(rows)
        ? rows.map((row: any) => ({
            id: String(row?.id ?? ''),
            name:
              row?.label ??
              `Sale #${row?.id ?? ''} - ${row?.customer_name ?? 'Unknown Customer'}`,
            customer_id:
              row?.customer_id ??
              row?.booking?.customer_id ??
              row?.customer?.id ??
              row?.customer?.customer_id ??
              row?.booking?.payload?.customer?.value ??
              row?.payload?.customer?.value ??
              null,
            receipt_no: row?.receipt_no ?? row?.invoice_no ?? null,
          }))
        : [];
      const filteredOptions = options.filter((option) => option.id);
      setSaleOptions([...initialOptions, ...filteredOptions]);

      if (filteredOptions.length === 1) {
        setSelectedSaleId(filteredOptions[0].id);
        loadSaleInfo(filteredOptions[0].id, false);
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('reUi.failedLoadSaleList'));
    } finally {
      setLoadingSales(false);
    }
  };

  const getSummaryCustomerId = (saleSummary: SaleSummary | null) =>
    saleSummary?.customer?.id ??
    saleSummary?.customer?.customer_id ??
    saleSummary?.customer?.ledger_id ??
    saleSummary?.booking?.payload?.customer?.value ??
    null;

  const getSaleCustomerId = (saleId: string, saleSummary: SaleSummary | null = summary) => {
    const option = saleOptions.find((item) => String(item.id) === String(saleId));
    return getSummaryCustomerId(saleSummary) ?? option?.customer_id ?? null;
  };

  const resolveCustomerLedgerId = async (saleId: string, saleSummary: SaleSummary | null = summary) => {
    const knownCustomerId = getSaleCustomerId(saleId, saleSummary);
    if (knownCustomerId) return knownCustomerId;

    const searchValue = saleSummary?.customer?.mobile || saleSummary?.customer?.name || '';
    if (!searchValue) return null;

    const response: any = await httpService.get(API_CHART_OF_ACCOUNTS_DDL_L4_URL, {
      params: {
        searchName: searchValue,
        acType: '',
      },
    });
    const rows =
      response?.data?.data?.data ??
      response?.data?.data ??
      [];

    if (!Array.isArray(rows) || rows.length === 0) return null;

    const customerName = normalizeMatchValue(saleSummary?.customer?.name);
    const customerMobile = normalizeMatchValue(saleSummary?.customer?.mobile);
    const matched =
      rows.find((row: any) => {
        const label = normalizeMatchValue(row?.label);
        const label2 = normalizeMatchValue(row?.label_2);
        return (
          (customerMobile && (label.includes(customerMobile) || label2.includes(customerMobile))) ||
          (customerName && label === customerName)
        );
      }) ?? rows[0];

    return matched?.value ?? matched?.id ?? null;
  };

  const normalizeInstallmentRows = (response: any): InstallmentRow[] => {
    const rows =
      response?.data?.data?.data?.data ??
      response?.data?.data?.data ??
      response?.data?.data ??
      response?.data ??
      [];

    return Array.isArray(rows)
      ? rows.map((row: any) => ({
          id: row?.id ?? row?.installment_id ?? null,
          installment_id: row?.installment_id ?? row?.id ?? null,
          installment_no: row?.installment_no ?? row?.inst_no ?? '-',
          due_date: toRowDate(row?.due_date ?? row?.installment_date ?? row?.inst_date ?? ''),
          amount: toNumber(row?.amount ?? row?.due_amount ?? row?.installment_amount),
          invoice_no: row?.invoice_no ?? row?.sales_invoice ?? row?.receipt_no ?? null,
          early_payment_date: row?.early_payment_date ? toRowDate(row.early_payment_date) : null,
          early_payment_discount: toNumber(row?.early_payment_discount ?? row?.early_discount),
          paid_amount: toNumber(row?.paid_amount ?? row?.received_amount),
          due_amount: toNumber(row?.due_amount),
          status: row?.status ?? null,
          received_date: row?.received_date ?? null,
          payments: Array.isArray(row?.payments) ? row.payments : undefined,
        }))
      : [];
  };

  const loadSavedInstallments = async (saleId: string, saleSummary: SaleSummary | null = summary) => {
    const customerId = await resolveCustomerLedgerId(saleId, saleSummary);
    if (!customerId) {
      setSavedInstallments([]);
      setSavedInstallmentsLoaded(true);
      return [];
    }

    try {
      setInstallmentsLoading(true);
      const response: any = await httpService.get(
        `${API_INSTALLMENT_DETAILS_BY_ID_URL}/${customerId}?report=true`,
      );
      const rows = normalizeInstallmentRows(response);
      const saleOption = saleOptions.find((item) => String(item.id) === String(saleId));
      const receiptNo = saleSummary?.receipt_no ?? saleOption?.receipt_no ?? null;
      const matchedRows = receiptNo
        ? rows.filter((row) => normalizeMatchValue(row.invoice_no) === normalizeMatchValue(receiptNo))
        : rows;
      const saleRows = sortInstallmentRows(matchedRows.length > 0 ? matchedRows : rows);
      setSavedInstallments(saleRows);
      setSavedInstallmentsLoaded(true);
      return saleRows;
    } catch (error: any) {
      setSavedInstallments([]);
      setSavedInstallmentsLoaded(true);
      toast.error(error?.response?.data?.message || t('reUi.failedLoadSchedule'));
      return [];
    } finally {
      setInstallmentsLoading(false);
    }
  };

  const loadSaleSummary = async (saleId: string) => {
    if (!saleId) {
      setSummary(null);
      setSavedInstallments([]);
      setSavedInstallmentsLoaded(false);
      return;
    }

    try {
      setSummaryLoading(true);
      const response: any = await httpService.get(`${API_UNIT_SALE_SUMMARY_URL}/${saleId}`);
      const saleSummary = response?.data?.data ?? null;
      setSummary(saleSummary);
      return saleSummary;
    } catch (error: any) {
      setSummary(null);
      toast.error(error?.response?.data?.message || t('reUi.failedLoadSaleSummary'));
      return null;
    } finally {
      setSummaryLoading(false);
    }
  };

  const loadSaleInfo = async (saleId: string, showEmptyMessage = true) => {
    if (!saleId) {
      toast.warning(t('reUi.selectSaleFirst'));
      return;
    }

    const saleSummary = await loadSaleSummary(saleId);
    const rows = await loadSavedInstallments(saleId, saleSummary);
    if (showEmptyMessage && rows.length === 0) {
      toast.info(t('reUi.noSavedSchedule'));
    }
  };

  useEffect(() => {
    loadUnitSaleOptions();
  }, []);

  const resetForm = () => {
    setSelectedSaleId('');
    setCustomerSearch('');
    setSummary(null);
    setSavedInstallments([]);
    setSavedInstallmentsLoaded(false);
    setStatementPlan(null);
    setEditingInstallmentId(null);
    setEditingRow(null);
    setInstallmentAmount('');
    setNumberOfInstallments('');
    setStartDate(dayjs().add(1, 'month').toDate());
    setEarlyPayment(false);
    setEarlyDiscount('');
    setEarlyPaymentDate(null);
  };

  const validate = () => {
    if (hasSavedInstallments) {
      toast.info(t('reUi.scheduleExists'));
      return false;
    }
    if (!selectedSaleId) {
      toast.warning(t('reUi.selectSaleFirst'));
      return false;
    }
    if (!summary) {
      toast.warning(t('reUi.loadSummaryFirst'));
      return false;
    }
    if (scheduleBaseAmount <= 0) {
      toast.warning(t('reUi.noInstallmentRemains'));
      return false;
    }
    if (toNumber(installmentAmount) <= 0) {
      toast.warning(t('reUi.installmentAmountPositive'));
      return false;
    }
    if (toNumber(numberOfInstallments) <= 0) {
      toast.warning(t('reUi.installmentsNoPositive'));
      return false;
    }
    if (!startDate) {
      toast.warning(t('reUi.startDateRequired'));
      return false;
    }
    if (earlyPayment && toNumber(earlyDiscount) > 0 && !earlyPaymentDate) {
      toast.warning(t('reUi.earlyPaymentDateRequired'));
      return false;
    }
    return true;
  };

  const getInstallmentKey = (row: InstallmentRow) =>
    String(row.installment_id ?? row.id ?? `${row.installment_no}-${row.due_date}`);

  const startEditInstallment = (row: InstallmentRow) => {
    const key = getInstallmentKey(row);
    setEditingInstallmentId(key);
    setEditingRow({
      ...row,
      dueDateValue: parseDisplayDate(row.due_date),
      amountValue: String(row.amount || ''),
      earlyPaymentDateValue: parseDisplayDate(row.early_payment_date),
      earlyDiscountValue: String(row.early_payment_discount || ''),
    });
  };

  const cancelEditInstallment = () => {
    setEditingInstallmentId(null);
    setEditingRow(null);
  };

  const postInstallmentUpdate = (
    row: InstallmentRow,
    amount: number,
    dueDate: Date,
    earlyPaymentDate?: Date | null,
    earlyDiscount?: number,
  ) => {
    const installmentId = row.installment_id ?? row.id;
    if (!installmentId) {
      throw new Error('Installment id not found');
    }

    const payload: any = {
      installment_id: installmentId,
      due_date: dayjs(dueDate).format('YYYY-MM-DD'),
      amount,
    };

    if (earlyPaymentDate !== undefined || earlyDiscount !== undefined) {
      payload.early_payment_date = earlyPaymentDate ? dayjs(earlyPaymentDate).format('YYYY-MM-DD') : null;
      payload.early_discount = toNumber(earlyDiscount);
      payload.early_payment_discount = toNumber(earlyDiscount);
    }

    return httpService.post(API_UNIT_SALE_INSTALLMENT_UPDATE_URL, payload);
  };

  const createBalancingInstallment = (amount: number, afterRow: InstallmentRow) => {
    const afterDate = parseDisplayDate(afterRow.due_date) ?? dayjs().toDate();
    return httpService.post(API_UNIT_SALE_INSTALLMENT_CREATE_URL, {
      booking_id: Number(selectedSaleId),
      amount,
      start_date: dayjs(afterDate).add(1, 'month').format('YYYY-MM-DD'),
      number_of_installments: 1,
      early_payment: false,
      early_discount: 0,
      early_payment_date: null,
    });
  };

  const saveInstallmentEdit = async () => {
    if (!editingRow) return;

    const installmentId = editingRow.installment_id ?? editingRow.id;
    if (!installmentId) {
      toast.error(t('reUi.installmentIdNotFound'));
      return;
    }
    if (!editingRow.dueDateValue) {
      toast.warning(t('reUi.dueDateRequired'));
      return;
    }
    if (toNumber(editingRow.amountValue) <= 0) {
      toast.warning(t('reUi.amountPositive'));
      return;
    }

    const editKey = getInstallmentKey(editingRow);
    const editedAmount = toNumber(editingRow.amountValue);
    const editedIndex = savedInstallments.findIndex((row) => getInstallmentKey(row) === editKey);
    if (editedIndex < 0) {
      toast.error(t('reUi.installmentRowNotFound'));
      return;
    }
    const isFirstInstallment = editedIndex === 0;
    if (isFirstInstallment && toNumber(editingRow.earlyDiscountValue) > 0 && !editingRow.earlyPaymentDateValue) {
      toast.warning(t('reUi.earlyPaymentDateRequired'));
      return;
    }

    const currentAmount = toNumber(savedInstallments[editedIndex]?.amount);
    const amountChanged = Math.abs(editedAmount - currentAmount) >= 0.01;
    const rowsWithEditedAmount = savedInstallments.map((row, index) =>
      index === editedIndex
        ? {
            ...row,
            due_date: dayjs(editingRow.dueDateValue).format('DD/MM/YYYY'),
            amount: editedAmount,
            early_payment_date: isFirstInstallment && editingRow.earlyPaymentDateValue
              ? dayjs(editingRow.earlyPaymentDateValue).format('DD/MM/YYYY')
              : row.early_payment_date,
            early_payment_discount: isFirstInstallment
              ? toNumber(editingRow.earlyDiscountValue)
              : row.early_payment_discount,
          }
        : row,
    );
    const balanceAmount = scheduleBaseAmount - sumInstallmentAmounts(rowsWithEditedAmount);
    const shouldBalance = amountChanged && Math.abs(balanceAmount) >= 0.01;
    const nextRow = savedInstallments[editedIndex + 1] ?? null;
    const nextRowDate = nextRow ? parseDisplayDate(nextRow.due_date) : null;
    const nextAdjustedAmount = nextRow ? toNumber(nextRow.amount) + balanceAmount : 0;

    if (shouldBalance && nextRow) {
      if (!(nextRow.installment_id ?? nextRow.id)) {
        toast.error(t('reUi.nextInstallmentIdNotFound'));
        return;
      }
      if (!nextRowDate) {
        toast.warning(t('reUi.nextDueDateInvalid'));
        return;
      }
      if (nextAdjustedAmount <= 0) {
        toast.warning(t('reUi.nextAmountPositive'));
        return;
      }
    }

    if (shouldBalance && !nextRow && balanceAmount < 0) {
      toast.warning(t('reUi.totalExceedsBase'));
      return;
    }

    try {
      setUpdatingInstallmentId(editKey);
      const response: any = await postInstallmentUpdate(
        editingRow,
        editedAmount,
        editingRow.dueDateValue,
        isFirstInstallment ? editingRow.earlyPaymentDateValue : undefined,
        isFirstInstallment ? toNumber(editingRow.earlyDiscountValue) : undefined,
      );

      if (shouldBalance && nextRow && nextRowDate) {
        await postInstallmentUpdate(nextRow, nextAdjustedAmount, nextRowDate);
      } else if (shouldBalance && balanceAmount > 0) {
        await createBalancingInstallment(balanceAmount, rowsWithEditedAmount[editedIndex]);
      }

      toast.success(response?.data?.message || t('reUi.installmentUpdated'));
      cancelEditInstallment();
      loadSaleInfo(selectedSaleId, false);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || t('reUi.installmentUpdateFailed'));
    } finally {
      setUpdatingInstallmentId(null);
    }
  };

  const savingRef = useRef(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingRef.current) return;
    if (!validate()) return;

    try {
      savingRef.current = true;
      setSaving(true);
      const payload = {
        booking_id: Number(selectedSaleId),
        amount: toNumber(installmentAmount),
        start_date: dayjs(startDate).format('YYYY-MM-DD'),
        number_of_installments: Number(numberOfInstallments),
        early_payment: earlyPayment,
        early_discount: earlyPayment ? toNumber(earlyDiscount) : 0,
        early_payment_date: earlyPayment && earlyPaymentDate ? dayjs(earlyPaymentDate).format('YYYY-MM-DD') : null,
      };
      const response: any = await httpService.post(API_UNIT_SALE_INSTALLMENT_CREATE_URL, payload);
      toast.success(response?.data?.message || t('reUi.scheduleCreated'));
      setInstallmentAmount('');
      setNumberOfInstallments('');
      setEarlyPayment(false);
      setEarlyDiscount('');
      setEarlyPaymentDate(null);
      loadSaleInfo(selectedSaleId, false);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('reUi.scheduleCreateFailed'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <>
      <HelmetTitle title={t('uiLabel.Real Estate Installment Create')} />

      <form onSubmit={handleSubmit}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">{t('uiLabel.Real Estate Installment Create')}</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {t('reUi.createScheduleHint')}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2 max-sm:w-full max-sm:[&>button]:flex-1 max-sm:[&>button:first-of-type]:order-last max-sm:[&>button:first-of-type]:basis-full">
            <PrintFontInput
              id="statement_font_size"
              name="statement_font_size"
              label={t('uiLabel.Font')}
              value={String(printFontSize)}
              onChange={handlePrintFontSizeChange}
              onKeyDown={(e: React.KeyboardEvent) => {
                if (e.key === 'Enter') e.preventDefault();
              }}
              type="text"
              className="font-medium text-sm w-20! text-center"
            />
            <PrintButton
              onClick={startPrintStatement}
              label={t('uiLabel.Print Installment Statement')}
              disabled={
                !hasSavedInstallments || installmentsLoading || summaryLoading || statementLoading
              }
              title={
                hasSavedInstallments
                  ? t('reUi.printStatementHint')
                  : t('reUi.loadSavedPlanFirst')
              }
            />
            <ButtonLoading
              onClick={(e: any) => {
                e?.preventDefault?.();
                resetForm();
              }}
              label={t('uiLabel.Reset')}
              className=""
              icon={<FiRefreshCcw className="text-lg mr-2" />}
            />
          </div>
        </div>

        <div className={`rounded ${CARD} p-3`}>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="md:col-span-5">
              <DropdownCommon
                id="booking_id"
                name="booking_id"
                label={t('uiLabel.Unit Sale')}
                value={selectedSaleId}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                  const saleId = e.target.value;
                  setSelectedSaleId(saleId);
                  setSavedInstallments([]);
                  setSavedInstallmentsLoaded(false);
                  setStatementPlan(null);
                  loadSaleSummary(saleId);
                }}
                className="bg-transparent"
                data={saleOptions}
              />
            </div>
            <div className="md:col-span-5">
              <InputElement
 id="customer_search"
 name="customer_search"
 label={t('uiLabel.Customer / Mobile / Unit')}
 placeholder={t('uiLabel.Type customer, mobile or unit')}
 className=""
 value={customerSearch}
 onChange={(e: any) => setCustomerSearch(e.target.value)}
              />
            </div>
            <div className="flex items-end md:col-span-2">
              <ButtonLoading
                onClick={(e: any) => {
                  e?.preventDefault?.();
                  if (selectedSaleId) {
                    loadSaleInfo(selectedSaleId);
                  } else {
                    loadUnitSaleOptions(customerSearch);
                  }
                }}
                buttonLoading={loadingSales || summaryLoading || installmentsLoading}
                label={t('uiLabel.Load')}
                className="w-full"
                icon={<FiSearch className="text-lg mr-2" />}
              />
            </div>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className={`rounded ${CARD} p-3 lg:col-span-5`}>
            <h3 className="mb-2 text-sm font-semibold">{t('reUi.saleSummary')}</h3>
            <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
              <div className="rounded border border-[rgb(var(--c-border))] p-2">
                <div className="text-xs text-gray-500">{t('uiLabel.Customer')}</div>
                <div className="font-medium">{summaryLoading ? t('reUi.loading') : summary?.customer?.name || '-'}</div>
                <div className="text-xs text-gray-500">{summary?.customer?.mobile || '-'}</div>
              </div>
              <div className="rounded border border-[rgb(var(--c-border))] p-2">
                <div className="text-xs text-gray-500">{t('uiLabel.Unit')}</div>
                <div className="font-medium">{summary?.booking?.unit_label || '-'}</div>
                <div className="text-xs text-gray-500">{summary?.booking?.parking_label || '-'}</div>
              </div>
              <div className="rounded border border-[rgb(var(--c-border))] p-2 text-right">
                <div className="text-xs text-gray-500">{t('reUi.totalSale')}</div>
                <div className="font-semibold">{formatAmount(totalAmount)}</div>
              </div>
              <div className="rounded border border-[rgb(var(--c-border))] p-2 text-right">
                <div className="text-xs text-gray-500">{t('reUi.bookingMoney')}</div>
                <div className="font-semibold">{formatAmount(bookingAmount)}</div>
              </div>
              <div className="rounded border border-[rgb(var(--c-border))] p-2 text-right">
                <div className="text-xs text-gray-500">{t('uiLabel.Down Payment')}</div>
                <div className="font-semibold">{formatAmount(downPaymentAmount)}</div>
              </div>
              <div className="rounded border border-[rgb(var(--c-border))] p-2 text-right">
                <div className="text-xs text-gray-500">{t('reUi.installmentBase')}</div>
                <div className="font-semibold">{formatAmount(scheduleBaseAmount)}</div>
              </div>
            </div>
          </div>

          <div className={`rounded ${CARD} p-3 lg:col-span-7 ${scheduleLocked ? 'opacity-70' : ''}`}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">{t('reUi.schedule')}</h3>
              {scheduleLocked ? (
                <span className="rounded border border-amber-500/40 px-2 py-0.5 text-xs font-medium text-amber-500">
                  {t('uiLabel.Already Created')}
                </span>
              ) : null}
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <InputElement
 id="installment_amount"
 name="installment_amount"
 label={t('uiLabel.Installment Amount')}
 type="number"
 className=""
 disabled={scheduleLocked}
 value={installmentAmount}
 onChange={(e: any) => setInstallmentAmount(e.target.value)}
              />
              <InputElement
 id="number_of_installments"
 name="number_of_installments"
 label={t('reUi.installmentsNo')}
 type="number"
 className=""
 disabled={scheduleLocked}
 value={numberOfInstallments}
 onChange={(e: any) => setNumberOfInstallments(e.target.value)}
              />
              <div>
                <label className="mb-1 block text-sm text-gray-900 dark:text-[rgb(var(--c-text))]">{t('uiLabel.Start Date')}</label>
                <InputDatePicker
 selectedDate={startDate}
 setSelectedDate={setStartDate}
 setCurrentDate={setStartDate}
 className="font-medium text-sm w-full "
 disabled={scheduleLocked}
                />
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
              {/* The same switch the branch settings use, rather than a bare
                  checkbox -- this turns a feature on for the schedule, which
                  is what a switch says and a tick box does not. */}
              <div className="flex items-center pt-6">
                <ToggleSwitch
                  label={t('uiLabel.Early Payment Discount?')}
                  checked={earlyPayment}
                  disabled={scheduleLocked}
                  onChange={setEarlyPayment}
                />
              </div>
              {/* Out of sight while the switch is off, but still holding their
                  place: the two only mean anything to an early payment, yet
                  taking their height away with them moved the Create button up
                  and down every time the switch was touched.

                  `invisible` is visibility:hidden, so the row keeps its height
                  and the boxes leave the tab order -- which display:none and a
                  disabled box each get half right. */}
              <div className={earlyPayment ? '' : 'invisible'} aria-hidden={!earlyPayment}>
                <InputElement
 id="early_discount"
 name="early_discount"
 label={t('uiLabel.Early Discount')}
 type="number"
 className=""
 disabled={scheduleLocked}
 value={earlyDiscount}
 onChange={(e: any) => setEarlyDiscount(e.target.value)}
                />
              </div>
              <div className={earlyPayment ? '' : 'invisible'} aria-hidden={!earlyPayment}>
                <label className="mb-1 block text-sm text-gray-900 dark:text-[rgb(var(--c-text))]">{t('uiLabel.Early Payment Date')}</label>
                <InputDatePicker
 selectedDate={earlyPaymentDate}
 setSelectedDate={setEarlyPaymentDate}
 setCurrentDate={setEarlyPaymentDate}
 className="font-medium text-sm w-full "
 disabled={scheduleLocked}
                />
              </div>
            </div>

            <div className="mt-4">
              <ButtonLoading
                type="submit"
                onClick={() => {}}
                disabled={scheduleLocked}
                buttonLoading={saving}
                label={t('uiLabel.Create Installments')}
                className=""
                icon={<FiSave className="text-lg mr-2" />}
              />
            </div>
          </div>
        </div>

        <div className={`mt-3 overflow-x-auto rounded ${CARD}`}>
          <table className="w-full text-sm">
            <thead className={TABLE_HEAD}>
              <tr>
                <th className="p-2 text-center">{t('uiLabel.Inst No')}</th>
                <th className="p-2 text-left">{t('uiLabel.Due Date')}</th>
                <th className="p-2 text-right">{t('uiLabel.Amount')}</th>
                <th className="p-2 text-left">{t('uiLabel.Early Pay Date')}</th>
                <th className="p-2 text-right">{t('uiLabel.Early Discount')}</th>
                <th className="p-2 text-center">{t('uiLabel.Action')}</th>
              </tr>
            </thead>
            <tbody>
              {installmentsLoading ? (
                <tr>
                  <td colSpan={6} className="p-3 text-center text-gray-500">
                    {t('reUi.loadingSchedule')}
                  </td>
                </tr>
              ) : previewRows.length > 0 ? (
                previewRows.map((row) => (
                  <tr key={`${row.installment_no}-${row.due_date}`} className="border-t border-[rgb(var(--c-border))]">
                    <td className="p-2 text-center">{row.installment_no}</td>
                    <td className="p-2">{formatDueDate(row.due_date)}</td>
                    <td className="p-2 text-right">{formatAmount(row.amount)}</td>
                    <td className="p-2 text-gray-500">-</td>
                    <td className="p-2 text-right text-gray-500">-</td>
                    <td className="p-2 text-center text-gray-500">-</td>
                  </tr>
                ))
              ) : savedInstallments.length > 0 ? (
                savedInstallments.map((row, index) => {
                  const rowKey = getInstallmentKey(row);
                  const isEditing = editingInstallmentId === rowKey && !!editingRow;
                  const activeEditingRow = isEditing ? editingRow : null;
                  const isUpdating = updatingInstallmentId === rowKey;
                  const isFirstRow = index === 0;

                  return (
                    <tr key={`${rowKey}-${row.due_date}`} className="border-t border-[rgb(var(--c-border))]">
                      <td className="p-2 text-center">{row.installment_no}</td>
                      <td className="p-2">
                        {isEditing ? (
                          <InputDatePicker
                            selectedDate={activeEditingRow?.dueDateValue ?? null}
                            setSelectedDate={(date) =>
                              setEditingRow((prev) => (prev ? { ...prev, dueDateValue: date } : prev))
                            }
                            setCurrentDate={(date) =>
                              setEditingRow((prev) => (prev ? { ...prev, dueDateValue: date } : prev))
                            }
                            className="w-36 text-sm"
                          />
                        ) : (
                          formatDueDate(row.due_date)
                        )}
                      </td>
                      <td className="p-2 text-right">
                        {isEditing ? (
                          <Input
                            type="number"
                            value={activeEditingRow?.amountValue ?? ''}
                            onChange={(e) =>
                              setEditingRow((prev) =>
                                prev ? { ...prev, amountValue: e.target.value } : prev,
                              )
                            }
                            className={fieldClass(undefined, 'w-32 text-right')}
                          />
                        ) : (
                          formatAmount(row.amount)
                        )}
                      </td>
                      <td className="p-2">
                        {isEditing && isFirstRow ? (
                          <InputDatePicker
                            selectedDate={activeEditingRow?.earlyPaymentDateValue ?? null}
                            setSelectedDate={(date) =>
                              setEditingRow((prev) => (prev ? { ...prev, earlyPaymentDateValue: date } : prev))
                            }
                            setCurrentDate={(date) =>
                              setEditingRow((prev) => (prev ? { ...prev, earlyPaymentDateValue: date } : prev))
                            }
                            className="w-36 text-sm"
                          />
                        ) : isFirstRow ? (
                          row.early_payment_date || '-'
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="p-2 text-right">
                        {isEditing && isFirstRow ? (
                          <Input
                            type="number"
                            value={activeEditingRow?.earlyDiscountValue ?? ''}
                            onChange={(e) =>
                              setEditingRow((prev) =>
                                prev ? { ...prev, earlyDiscountValue: e.target.value } : prev,
                              )
                            }
                            className={fieldClass(undefined, 'w-32 text-right')}
                          />
                        ) : isFirstRow && row.early_payment_discount ? (
                          formatAmount(row.early_payment_discount)
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="p-2 text-center">
                        {isEditing ? (
                          <div className="flex justify-center gap-2">
                            <Button
                              type="button"
                              onClick={saveInstallmentEdit}
                              disabled={isUpdating}
                              variant="default"
                              className="inline-flex items-center gap-1 px-3 text-xs font-semibold disabled:opacity-60"
                            >
                              <FiSave />
                              {isUpdating ? t('reUi.saving') : t('uiLabel.Save')}
                            </Button>
                            <Button
                              type="button"
                              onClick={cancelEditInstallment}
                              disabled={isUpdating}
                              variant="outline"
                              className="inline-flex items-center gap-1 px-3 text-xs font-semibold disabled:opacity-60"
                            >
                              <FiX />
                              {t('uiLabel.Cancel')}
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            onClick={() => startEditInstallment(row)}
                            variant="default"
                            className="inline-flex items-center gap-1 px-3 text-xs font-semibold"
                          >
                            <FiEdit2 />
                            {t('uiLabel.Edit')}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="p-3 text-center text-gray-500">
                    {savedInstallmentsLoaded
                      ? t('reUi.noSavedScheduleDot')
                      : t('reUi.selectSaleEnterSchedule')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {/* ⚠️ OFF THE SCREEN, NOT display:none. The sheet measures its own rows
            to work out how many fit on a page, and a hidden node measures zero.
            The width is the printed content width (A4 less 8mm either side)
            plus the sheet's own 2rem padding, so the measurement is taken at
            exactly the width it will print at. */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '-10000px',
            top: 0,
            width: 'calc(194mm + 4rem)',
            pointerEvents: 'none',
          }}
        >
          {designDoc ? (
            <DocumentPrint ref={designDocRef} template={designDoc.template} data={designDoc.data} />
          ) : statementPlan ? (
            <InstallmentStatementPrint
              ref={printRef}
              plans={[statementPlan]}
              fontSize={printFontSize}
            />
          ) : null}
        </div>
      </form>
    </>
  );
}
