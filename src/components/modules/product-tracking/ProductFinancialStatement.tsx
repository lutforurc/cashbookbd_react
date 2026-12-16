import { useEffect, useMemo, useRef, useState } from 'react';
import { formatAppDate } from '../../utils/utils-functions/appDate';
import { useDispatch, useSelector } from 'react-redux';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import { Trans, useTranslation } from 'react-i18next';
import { FiPrinter, FiSearch } from 'react-icons/fi';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Loader from '../../../common/Loader';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../utils/fields/DatePicker';
import BranchDropdown from '../../utils/utils-functions/BranchDropdown';
import DdlMultiline from '../../utils/utils-functions/DdlMultiline';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { getDdlProtectedBranch } from '../branch/ddlBranchSlider';
import { useTrackedProducts } from './useTrackedProducts';
import { StatementRow, useProductStatement } from './productStatementSlice';

// Translation keys, read through t() at render.
const LINE_LABELS: Record<string, string> = {
  sales_bill: 'uiLabel.Sales Bill',
  sales_return: 'uiLabel.Sales Return',
  purchase_bill: 'uiLabel.Purchase Bill',
  purchase_return: 'uiLabel.Purchase Return',
  cash_received: 'uiLabel.Cash Received',
  cash_payment: 'uiLabel.Cash Payment',
  bank_received: 'uiLabel.Bank Received',
  bank_payment: 'uiLabel.Bank Payment',
  journal_received: 'stockUi.tracking.journalReceived',
  journal_payment: 'stockUi.tracking.journalPayment',
};

const money = (value: number) => (value ? thousandSeparator(Number(value)) : '-');

/**
 * YYYY-MM-DD out of whatever the date picker hands over.
 *
 * toISOString() cannot be used: it converts to UTC, and in GMT+6 local midnight
 * is the previous evening in UTC. Picking 28/07 would then ask the report for
 * 27/07 -- the whole range slipping back by a day.
 */
const toIsoDate = (value: any): string => {
  if (!value) return '';
  if (typeof value === 'string') return value.slice(0, 10);

  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';

  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');

  return `${d.getFullYear()}-${month}-${day}`;
};

/**
 * Product Financial Statement.
 *
 * ⚠ This is a memo statement -- it will not agree with the General Ledger,
 *   because which money went against which product is chosen by the user
 *   (opt-in). Entries left without a product never reach this page, so that
 *   gap is reported separately rather than quietly left out.
 */
const ProductFinancialStatement = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const branchDdl = useSelector((state: any) => state.branchDdl);
  const { data, loading, error, load } = useProductStatement();

  const [branchId, setBranchId] = useState(0);
  const [coa4Id, setCoa4Id] = useState(0);
  const [partyName, setPartyName] = useState('');
  const [productId, setProductId] = useState(0);
  const [startDate, setStartDate] = useState<any>(null);
  const [endDate, setEndDate] = useState<any>(null);

  // ledger context -- deactivated products come through too, so older figures stay readable
  const { products } = useTrackedProducts('ledger', branchId || undefined, true, coa4Id || undefined);

  const printRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('uiLabel.Product Financial Statement'),
  });

  useEffect(() => {
    dispatch(getDdlProtectedBranch() as any);
  }, [dispatch]);

  const branchOptions = useMemo(
    () => [
      { id: '0', name: t('uiLabel.All Branch') },
      ...((branchDdl?.protectedData?.data ?? []) as Array<{ id: any; name: string; name_local?: string }>).map((b) => ({
        ...b,
        id: String(b.id),
        name: b.name,
      })),
    ],
    [branchDdl?.protectedData?.data, t],
  );

  const productOptions = useMemo(
    () => [
      { id: 0, name: t('stockUi.tracking.selectProductOption') },
      ...products.map((p) => ({ id: p.id, name: p.is_active ? p.name : t('stockUi.tracking.nameInactive', { name: p.name }) })),
    ],
    [products, t],
  );

  const apply = () => {
    const start = toIsoDate(startDate);
    const end = toIsoDate(endDate);

    if (!productId) return toast.error(t('stockUi.tracking.selectAProduct'));
    if (!start || !end) return toast.error(t('stockUi.tracking.giveDateRange'));
    if (start > end) return toast.error(t('stockUi.tracking.startAfterEnd'));

    load({ product_id: productId, branch_id: branchId, coa4_id: coa4Id, start_date: start, end_date: end });
  };

  const s = data?.summary;

  const cell = (label: string, value: number, strong = false) => (
    <div className="flex justify-between gap-4 py-1">
      <span className={strong ? 'font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]' : ''}>{label}</span>
      <span className={`text-right tabular-nums ${strong ? 'font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]' : ''}`}>
        {thousandSeparator(Number(value ?? 0))}
      </span>
    </div>
  );

  return (
    <div className="p-2">
      <HelmetTitle title={t('uiLabel.Product Financial Statement')} />

      {/* ------------------ filters ------------------ */}
      <div className="mb-4 grid grid-cols-1 items-end gap-3 md:grid-cols-3 xl:grid-cols-6">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('uiLabel.Branch')}</label>
          <BranchDropdown
 id="branch_id"
 name="branch_id"
 className="w-full p-1 text-sm "
 branchDdl={branchOptions}
 value={String(branchId)}
 onChange={(e) => setBranchId(Number(e.target.value))}
          />
        </div>

        <div className="xl:col-span-2">
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
            {t('uiLabel.Customer / Supplier')}
          </label>
          <DdlMultiline
 id="coa4_id"
 name="coa4_id"
 className=""
 placeholder={t('uiLabel.All parties')}
 value={coa4Id ? { value: String(coa4Id), label: partyName } : null}
 onSelect={(selected) => {
              setCoa4Id(selected ? Number(selected.value) : 0);
              setPartyName(selected?.label ?? '');
            }}
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('uiLabel.Product')}</label>
          <DropdownCommon
 id="product_id"
 name="product_id"
 className=""
 value={String(productId)}
 data={productOptions}
 onChange={(e) => setProductId(Number(e.target.value))}
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('uiLabel.Start Date')}</label>
          <InputDatePicker
            onRange={(from, to) => {
              setStartDate(from);
              setEndDate(to);
            }}
 setCurrentDate={setStartDate}
 className="font-medium text-sm w-full "
 selectedDate={startDate}
 setSelectedDate={setStartDate}
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('uiLabel.End Date')}</label>
          <InputDatePicker
 setCurrentDate={setEndDate}
 className="font-medium text-sm w-full "
 selectedDate={endDate}
 setSelectedDate={setEndDate}
          />
        </div>

        {/* h-10 keeps the buttons level with the input and dropdown beside them;
            without it they sat short in the filter row. */}
        <div className="flex items-end gap-2 xl:col-span-2">
          <ButtonLoading
            onClick={apply}
            buttonLoading={loading}
            label={t('uiLabel.Apply')}
            className="whitespace-nowrap"
            icon={<FiSearch className="text-lg mr-2" />}
          />
          {data ? (
            <ButtonLoading
              onClick={handlePrint}
              buttonLoading={false}
              label={t('uiLabel.Print')}
              className="whitespace-nowrap"
              icon={<FiPrinter className="text-lg mr-2" />}
            />
          ) : null}
        </div>
      </div>

      {error ? (
        <p className="rounded-sm bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-300">
          {error}
        </p>
      ) : null}

      {loading ? <Loader /> : null}

      {!loading && !data && !error ? (
        <p className="p-4 text-sm text-gray-500 dark:text-gray-400">
          <Trans i18nKey="stockUi.tracking.chooseThenApply" components={{ b: <b /> }} />
        </p>
      ) : null}

      {/* ------------------ report ------------------ */}
      {data ? (
        <div ref={printRef} className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4">
          <div className="mb-3 text-center">
            <h2 className="text-lg font-bold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.Product Financial Statement')}</h2>
            <p className="text-sm">
              {data.product.name}
              {data.product.barcode ? ` (${data.product.barcode})` : ''}
            </p>
            <p className="text-sm">
              {data.party.name} · {data.branch.name}
            </p>
            <p className="text-sm">
              {formatAppDate(data.start_date) || data.start_date} — {formatAppDate(data.end_date) || data.end_date}
            </p>
          </div>

          <p className="mb-3 rounded-sm bg-amber-50 p-2 text-xs leading-snug text-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
            {data.notice}
            {data.unmapped.rows_count > 0 ? (
              <>
                {' '}
                <Trans
                  i18nKey="stockUi.tracking.unmappedNotice"
                  values={{
                    n: data.unmapped.rows_count,
                    received: thousandSeparator(data.unmapped.received),
                    payment: thousandSeparator(data.unmapped.payment),
                  }}
                  components={{ b: <b /> }}
                />
              </>
            ) : null}
          </p>

          <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-sm border border-[rgb(var(--c-border))] p-3 text-sm">
              <h3 className="mb-2 font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('stockUi.tracking.receivableSales')}</h3>
              {cell(t('stockUi.tracking.openingReceivable'), s!.opening_receivable)}
              {cell(t('uiLabel.Sales Bill'), s!.sales_bill)}
              {cell(t('uiLabel.Sales Return'), -s!.sales_return)}
              {cell(t('uiLabel.Cash Received'), -s!.cash_received)}
              <hr className="my-1 border-[rgb(var(--c-border))]" />
              {cell(t('stockUi.tracking.closingReceivable'), s!.closing_receivable, true)}
            </div>

            <div className="rounded-sm border border-[rgb(var(--c-border))] p-3 text-sm">
              <h3 className="mb-2 font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('stockUi.tracking.payablePurchase')}</h3>
              {cell(t('stockUi.tracking.openingPayable'), s!.opening_payable)}
              {cell(t('uiLabel.Purchase Bill'), s!.purchase_bill)}
              {cell(t('uiLabel.Purchase Return'), -s!.purchase_return)}
              {cell(t('uiLabel.Cash Payment'), -s!.cash_payment)}
              <hr className="my-1 border-[rgb(var(--c-border))]" />
              {cell(t('stockUi.tracking.closingPayable'), s!.closing_payable, true)}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-600 dark:text-gray-300">
              <thead className="bg-[rgb(var(--c-table-head))] uppercase text-gray-700 dark:text-gray-200">
                <tr>
                  <th className="px-2 py-2">{t('uiLabel.Date')}</th>
                  <th className="px-2 py-2">{t('uiLabel.Voucher')}</th>
                  <th className="px-2 py-2">{t('uiLabel.Type')}</th>
                  <th className="px-2 py-2">{t('uiLabel.Party')}</th>
                  <th className="px-2 py-2 text-right">{t('uiLabel.Qty')}</th>
                  <th className="px-2 py-2 text-right">{t('uiLabel.Rate')}</th>
                  <th className="px-2 py-2 text-right">{t('uiLabel.Sales Bill')}</th>
                  <th className="px-2 py-2 text-right">{t('uiLabel.Purchase Bill')}</th>
                  <th className="px-2 py-2 text-right">{t('uiLabel.Received')}</th>
                  <th className="px-2 py-2 text-right">{t('uiLabel.Payment')}</th>
                  <th className="px-2 py-2 text-right">{t('uiLabel.Receivable')}</th>
                  <th className="px-2 py-2 text-right">{t('uiLabel.Payable')}</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="px-2 py-4 text-center text-gray-500">
                      {t('uiLabel.No transactions in this range.')}
                    </td>
                  </tr>
                ) : null}

                {data.rows.map((row: StatementRow, index: number) => (
                  <tr
                    key={`${row.main_trx_id}-${row.line_type}-${index}`}
                    className="border-b border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]"
                  >
                    <td className="whitespace-nowrap px-2 py-1">{formatAppDate(row.vr_date) || row.vr_date}</td>
                    <td className="whitespace-nowrap px-2 py-1">{row.vr_no}</td>
                    <td className="whitespace-nowrap px-2 py-1">
                      {LINE_LABELS[row.line_type] ? t(LINE_LABELS[row.line_type]) : row.line_type}
                    </td>
                    <td className="px-2 py-1">{row.party_name}</td>
                    <td className="px-2 py-1 text-right tabular-nums">
                      {row.quantity ? thousandSeparator(row.quantity) : '-'}
                    </td>
                    <td className="px-2 py-1 text-right tabular-nums">
                      {row.rate ? thousandSeparator(row.rate) : '-'}
                    </td>
                    <td className="px-2 py-1 text-right tabular-nums">
                      {money(row.sales_bill - row.sales_return)}
                    </td>
                    <td className="px-2 py-1 text-right tabular-nums">
                      {money(row.purchase_bill - row.purchase_return)}
                    </td>
                    <td className="px-2 py-1 text-right tabular-nums">{money(row.cash_received)}</td>
                    <td className="px-2 py-1 text-right tabular-nums">{money(row.cash_payment)}</td>
                    <td className="px-2 py-1 text-right tabular-nums">
                      {thousandSeparator(row.receivable_balance)}
                    </td>
                    <td className="px-2 py-1 text-right tabular-nums">
                      {thousandSeparator(row.payable_balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default ProductFinancialStatement;
