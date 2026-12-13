import { FIELD_SELECT } from '../../../theme/fieldStyles';
import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { FiAlertTriangle, FiBarChart2, FiSearch } from 'react-icons/fi';
import dayjs from 'dayjs';
import { toast } from 'react-toastify';
import { Trans, useTranslation } from 'react-i18next';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../utils/fields/DatePicker';
import WarehouseDropdown from '../../utils/utils-functions/WarehouseDropdown';
import ProductDropdown from '../../utils/utils-functions/ProductDropdown';
import Table from '../../utils/others/Table';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { getDdlWarehouse } from '../warehouse/ddlWarehouseSlider';
import { getProductInReasons, getProductInReport } from './productInSlice';

/**
 * The register: what arrived, from where, and what it was worth.
 *
 * Approved and pending slips alike, the server's choice rather than a filter
 * here: the stock goes on the shelf at save, so a pending slip has already
 * changed the closing stock. Approval is a sign-off, and the list screen is
 * where it is done.
 */
const ProductInReport = () => {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch<any>();
  const productIn = useSelector((s: any) => s.productIn);
  const warehouseState = useSelector((s: any) => s.activeWarehouse);
  const warehouseOptions = Array.isArray(warehouseState?.data) ? warehouseState.data : [];
  const reasons: any[] = Array.isArray(productIn?.reasons) ? productIn.reasons : [];
  const report = productIn?.report || null;

  const [fromDate, setFromDate] = useState<Date | null>(dayjs().startOf('month').toDate());
  const [toDate, setToDate] = useState<Date | null>(dayjs().toDate());
  const [from, setFrom] = useState(dayjs().startOf('month').format('YYYY-MM-DD'));
  const [to, setTo] = useState(dayjs().format('YYYY-MM-DD'));
  const [warehouseId, setWarehouseId] = useState('');
  const [reasonId, setReasonId] = useState('');
  const [product, setProduct] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    dispatch(getDdlWarehouse());
    dispatch(getProductInReasons());
  }, [dispatch]);

  const load = () => {
    if (!from || !to) {
      toast.error(t('stockUi.inOut.pickBothDates'));
      return;
    }

    setLoading(true);
    dispatch(
      getProductInReport(
        {
          from_date: from,
          to_date: to,
          to_warehouse_id: warehouseId || undefined,
          reason_id: reasonId || undefined,
          product_id: product?.value || undefined,
        },
        (response: any) => {
          if (!response?.success) toast.error(response?.message || t('stockUi.inOut.failedToLoadRegister'));
          setLoading(false);
        },
      ),
    );
  };

  const rows = Array.isArray(report?.rows) ? report.rows : [];
  const byReason = Array.isArray(report?.by_reason) ? report.by_reason : [];
  const byProduct = Array.isArray(report?.by_product) ? report.by_product : [];
  const unpriced = report?.unpriced || {};
  const unpricedLines = Number(unpriced?.line_count || 0);

  const rowColumns = [
    {
      key: 'sl',
      header: t('uiLabel.Sl'),
      headerClass: 'text-center w-16',
      cellClass: 'text-center w-16',
      render: (_row: any, index: number) => <span>{index + 1}</span>,
    },
    {
      key: 'in_date',
      header: t('uiLabel.Date'),
      headerClass: 'w-28',
      cellClass: 'w-28',
      render: (row: any) => <span>{row?.in_date || '-'}</span>,
    },
    {
      key: 'in_no',
      header: t('stockUi.productIn.inNo'),
      headerClass: 'w-40',
      cellClass: 'w-40',
      render: (row: any) => <span>{row?.in_no || '-'}</span>,
    },
    {
      key: 'product_name',
      header: t('uiLabel.Product'),
      render: (row: any) => <span>{row?.product_name || '-'}</span>,
    },
    {
      key: 'quantity',
      header: t('uiLabel.Qty'),
      headerClass: 'text-right w-28',
      cellClass: 'text-right w-28',
      render: (row: any) => (
        <span>
          {thousandSeparator(Number(row?.quantity || 0))} {row?.unit_name || ''}
        </span>
      ),
    },
    {
      key: 'rate',
      header: t('uiLabel.Rate'),
      headerClass: 'text-right w-28',
      cellClass: 'text-right w-28',
      render: (row: any) => <span>{thousandSeparator(Number(row?.rate || 0))}</span>,
    },
    {
      key: 'value',
      header: t('uiLabel.Value'),
      headerClass: 'text-right w-32',
      cellClass: 'text-right w-32',
      render: (row: any) => (
        <span
          className={
            Number(row?.value || 0) <= 0 ? 'font-semibold text-amber-600 dark:text-amber-400' : ''
          }
        >
          {thousandSeparator(Number(row?.value || 0))}
        </span>
      ),
    },
    {
      key: 'reason_name',
      header: t('uiLabel.Reason'),
      render: (row: any) => <span>{((i18n.language !== 'en' && row?.reason_name_local) || row?.reason_name) || '-'}</span>,
    },
    {
      key: 'warehouse_name',
      header: t('uiLabel.Warehouse'),
      render: (row: any) => <span>{row?.warehouse_name || '-'}</span>,
    },
    {
      key: 'note',
      header: t('uiLabel.Note'),
      render: (row: any) => <span>{row?.note || '-'}</span>,
    },
  ];

  const reasonColumns = [
    {
      key: 'reason_name',
      header: t('uiLabel.Reason'),
      render: (row: any) => <span>{((i18n.language !== 'en' && row?.reason_name_local) || row?.reason_name) || t('stockUi.inOut.noReason')}</span>,
    },
    {
      key: 'voucher_count',
      header: t('stockUi.inOut.slips'),
      headerClass: 'text-right w-24',
      cellClass: 'text-right w-24',
      render: (row: any) => <span>{Number(row?.voucher_count || 0)}</span>,
    },
    {
      key: 'value',
      header: t('uiLabel.Value'),
      headerClass: 'text-right w-32',
      cellClass: 'text-right w-32',
      render: (row: any) => <span>{thousandSeparator(Number(row?.value || 0))}</span>,
    },
  ];

  const productColumns = [
    {
      key: 'product_name',
      header: t('uiLabel.Product'),
      render: (row: any) => <span>{row?.product_name || '-'}</span>,
    },
    {
      key: 'quantity',
      header: t('uiLabel.Qty'),
      headerClass: 'text-right w-28',
      cellClass: 'text-right w-28',
      render: (row: any) => (
        <span>
          {thousandSeparator(Number(row?.quantity || 0))} {row?.unit_name || ''}
        </span>
      ),
    },
    {
      key: 'value',
      header: t('uiLabel.Value'),
      headerClass: 'text-right w-32',
      cellClass: 'text-right w-32',
      render: (row: any) => <span>{thousandSeparator(Number(row?.value || 0))}</span>,
    },
  ];

  return (
    <div>
      <HelmetTitle title={t('uiLabel.Product In Register')} />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 items-end mb-3">
        <InputDatePicker
          onRange={(from, to) => {
            setFromDate(from);
            ((date: Date | null) => { setFromDate(date); setFrom(date ? dayjs(date).format('YYYY-MM-DD') : ''); })(from);
            setToDate(to);
            ((date: Date | null) => { setToDate(date); setTo(date ? dayjs(date).format('YYYY-MM-DD') : ''); })(to);
          }}
          id="fromDate"
          name="fromDate"
          label={t('uiLabel.From')}
          selectedDate={fromDate}
          setSelectedDate={setFromDate}
          setCurrentDate={(date: Date | null) => {
            setFromDate(date);
            setFrom(date ? dayjs(date).format('YYYY-MM-DD') : '');
          }}
          className="w-full "
        />
        <InputDatePicker
          id="toDate"
          name="toDate"
          label={t('uiLabel.To')}
          selectedDate={toDate}
          setSelectedDate={setToDate}
          setCurrentDate={(date: Date | null) => {
            setToDate(date);
            setTo(date ? dayjs(date).format('YYYY-MM-DD') : '');
          }}
          className="w-full "
        />
        <div>
          <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
            {t('uiLabel.Warehouse')}
          </label>
          <WarehouseDropdown
            id="reportWarehouse"
            name="reportWarehouse"
            className="p-2"
            warehouseDdl={warehouseOptions}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setWarehouseId(e.target.value)}
            defaultValue={warehouseId}
            emptyLabel={t('stockUi.inOut.everyWarehouse')}
          />
        </div>
        <div>
          <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.Reason')}</label>
          <select
            value={reasonId}
            onChange={(e) => setReasonId(e.target.value)}
            className={`${FIELD_SELECT} block w-full px-2 text-sm`}
          >
            <option value="">{t('uiLabel.Every reason')}</option>
            {reasons.map((r) => (
              <option key={r.id} value={r.id}>
                {(i18n.language !== 'en' && r.name_local) || r.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">{t('uiLabel.Product')}</label>
          <ProductDropdown
            id="reportProduct"
            name="reportProduct"
            onSelect={(option: any) => setProduct(option)}
            defaultValue={product}
            value={product}
          />
        </div>
        <ButtonLoading
          onClick={load}
          buttonLoading={loading}
          label={t('uiLabel.Show')}
          className="whitespace-nowrap text-center mr-0 py-2"
          icon={<FiSearch className="text-lg mr-2" />}
        />
      </div>

      <div className="mb-3 flex items-center gap-2 rounded-lg border border-[rgb(var(--c-border))] px-3 py-2 text-sm text-[rgb(var(--c-text))]">
        <FiBarChart2 />
        <span>
          <Trans
            i18nKey="stockUi.productIn.periodSummary"
            values={{ amount: thousandSeparator(Number(report?.total_value || 0)) }}
            components={{ b: <b /> }}
          />
        </span>
      </div>

      {/* ⚠️ The lines nobody could price. Worth saying out loud, and worth saying
          where it can be acted on: they raised the quantity and not the value,
          and every one of them reads as pure profit when it is later sold. */}
      {unpricedLines > 0 && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-900/20 dark:text-amber-200">
          <FiAlertTriangle />
          <span>
            <Trans
              i18nKey="stockUi.productIn.unpricedSummary"
              values={{
                n: thousandSeparator(unpricedLines),
                qty: thousandSeparator(Number(unpriced?.quantity || 0)),
              }}
              components={{ b: <b /> }}
            />
          </span>
        </div>
      )}

      <h3 className="text-base font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] mb-2">
        {t('uiLabel.The slips')}
      </h3>
      <Table columns={rowColumns} data={rows} className="mb-6" noDataMessage={t('stockUi.productIn.nothingInPeriod')} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <h3 className="text-base font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] mb-2">
            {t('uiLabel.Where it came from')}
          </h3>
          <Table columns={reasonColumns} data={byReason} noDataMessage={t('stockUi.productIn.nothingCameIn')} />
        </div>
        <div>
          <h3 className="text-base font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))] mb-2">
            {t('uiLabel.Which goods')}
          </h3>
          <Table columns={productColumns} data={byProduct} noDataMessage={t('stockUi.productIn.nothingCameIn')} />
        </div>
      </div>
    </div>
  );
};

export default ProductInReport;
