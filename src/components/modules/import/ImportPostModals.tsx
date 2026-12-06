import { ICON_BUTTON_QUIET } from '../../../theme/buttonStyles';
import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { FiAlertTriangle, FiCheck, FiPrinter, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import InputDatePicker from '../../utils/fields/DatePicker';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import DdlMultiline from '../../utils/utils-functions/DdlMultiline';
import WarehouseDropdown from '../../utils/utils-functions/WarehouseDropdown';
import { getDdlWarehouse } from '../warehouse/ddlWarehouseSlider';
import { VoucherPrintRegistry } from '../vouchers/VoucherPrintRegistry';
import { useVoucherPrint } from '../vouchers';
import { IMPORT_ALLOCATIONS, IMPORT_COST_TYPES, dateFromIso, fmt, fmtDay, isoFromDate, trxTodayIso } from './importConstants';
import { isLanded, round2 } from './landedCost';
import { addImportLateCost, getImportPostPreview, postImportFile, unpostImportFile, updateImportSalesPrices } from './importSlice';
import type { ImportFileItem, ImportVoucher } from './importTypes';

const th = 'px-2 py-2 font-medium whitespace-nowrap';
const td = 'px-2 py-1.5 align-top text-[rgb(var(--c-text))]';
const fail = (message: any) => {
  if (message) toast.error(String(message));
};

/** The import screens' one modal: a dimmed page, a card, a title line with a close cross. */
export const ImportModal = ({
  title,
  onClose,
  children,
  footer,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) => {
  const { t } = useTranslation('common');
  // z-9999: above the top menu bar (z-9998) and the header; it ties the side
  // menu and wins by coming later. The dropdown menus portalled to the body
  // (react-select, z 9999) come later still, so they open over the modal.
  return (
    <div className="fixed inset-0 z-[9999] flex items-start justify-center bg-black/70 px-3 py-6 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`flex max-h-[92vh] w-full flex-col rounded-lg border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-xl ${wide ? 'max-w-[1200px]' : 'max-w-[760px]'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] px-4 py-3">
          <h2 className="text-base font-semibold text-[rgb(var(--c-text))]">{title}</h2>
          <button type="button" onClick={onClose} className={`${ICON_BUTTON_QUIET} rounded`} aria-label={t('importFile.close')} title={t('importFile.close')}>
            <FiX />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
        {footer ? <div className="flex flex-wrap justify-end gap-2 border-t border-[rgb(var(--c-border))] px-4 py-3">{footer}</div> : null}
      </div>
    </div>
  );
};

type Line = { coa4_id?: any; head_name?: string; debit?: any; credit?: any };

/** A voucher's lines: head, Dr, Cr, with the totals underneath. */
export const LinesTable = ({ lines }: { lines: Line[] }) => {
  const { t } = useTranslation('common');
  const dr = round2(lines.reduce((s, l) => s + (Number(l.debit) || 0), 0));
  const cr = round2(lines.reduce((s, l) => s + (Number(l.credit) || 0), 0));
  return (
    <div className="overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
      {/* Fixed widths, so Debit and Credit line up across every voucher in the preview. */}
      <table className="w-full table-fixed text-sm text-left">
        <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
          <tr>
            <th className={th}>{t('importFile.post.head')}</th>
            <th className={`${th} w-40 text-right`}>{t('importFile.post.debit')}</th>
            <th className={`${th} w-40 text-right`}>{t('importFile.post.credit')}</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i} className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
              <td className={td}>{l.head_name || `#${l.coa4_id}`}</td>
              <td className={`${td} text-right`}>{Number(l.debit) ? fmt(l.debit) : ''}</td>
              <td className={`${td} text-right`}>{Number(l.credit) ? fmt(l.credit) : ''}</td>
            </tr>
          ))}
          <tr className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-head))] font-semibold">
            <td className={td}>{t('importFile.post.total')}</td>
            <td className={`${td} text-right`}>{fmt(dr)}</td>
            <td className={`${td} text-right`}>{fmt(cr)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};

export const Notice = ({ tone, children }: { tone: 'danger' | 'warning'; children: React.ReactNode }) => (
  <p
    role="alert"
    className={`mb-2 flex items-start gap-2 rounded px-2 py-1.5 text-sm text-[rgb(var(--c-text))] ${tone === 'danger' ? 'bg-[rgb(var(--c-danger)/0.12)]' : 'bg-[rgb(var(--c-warning)/0.15)]'}`}
  >
    <FiAlertTriangle className={`mt-0.5 shrink-0 ${tone === 'danger' ? 'text-[rgb(var(--c-danger))]' : 'text-[rgb(var(--c-warning))]'}`} />
    {children}
  </p>
);

/**
 * Post to Stock & Accounts: what the post will write, read from the server's
 * own preview, then one Confirm. Anything that would stop the post is red and
 * keeps Confirm off.
 */
export const ImportPostPreviewModal = ({ fileId, onClose, onPosted }: { fileId: string; onClose: () => void; onPosted: () => void }) => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const warehouseState = useSelector((s: any) => s.activeWarehouse);
  const warehouses = Array.isArray(warehouseState?.data) ? warehouseState.data : [];
  const [warehouseId, setWarehouseId] = useState('');
  const [preview, setPreview] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    setLoading(true);
    dispatch(getImportPostPreview({ id: fileId, warehouse_id: warehouseId || undefined }))
      .unwrap()
      .then(setPreview)
      .catch(fail)
      .finally(() => setLoading(false));
  }, [fileId, warehouseId, dispatch]);

  const blockers: any[] = Array.isArray(preview?.blockers) ? preview.blockers : [];
  const warnings: any[] = Array.isArray(preview?.warnings) ? preview.warnings : [];
  const purchaseLines: Line[] = Array.isArray(preview?.purchase?.lines) ? preview.purchase.lines : [];
  const journals: any[] = Array.isArray(preview?.journals) ? preview.journals : [];
  const stock: any[] = Array.isArray(preview?.stock) ? preview.stock : [];
  const clearing = Number(preview?.clearing_balance_after) || 0;
  const needsWarehouse = Boolean(warehouseId) || blockers.some((b) => b.code === 'warehouse_required');

  useEffect(() => {
    if (needsWarehouse && !warehouses.length) dispatch(getDdlWarehouse());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsWarehouse]);

  const confirm = () => {
    setPosting(true);
    dispatch(postImportFile({ id: fileId, warehouse_id: warehouseId || undefined }))
      .unwrap()
      .then((res: any) => {
        toast.success(t('importFile.post.posted', { vrNo: String(res?.purchase_vr_no ?? '') }));
        onPosted();
      })
      .catch(fail)
      .finally(() => setPosting(false));
  };

  const say = (prefix: string, row: any) => t(`importFile.post.${prefix}.${row.code}`, { defaultValue: row.message || row.code });

  return (
    <ImportModal
      wide
      title={t('importFile.post.title')}
      onClose={onClose}
      footer={
        <>
          <ButtonLoading onClick={onClose} buttonLoading={false} label={t('importFile.close')} className="whitespace-nowrap text-center mr-0" icon={<FiX className="text-lg" />} />
          <ButtonLoading
            onClick={confirm}
            buttonLoading={posting}
            disabled={!preview || loading || posting || blockers.length > 0}
            label={t('importFile.post.confirm')}
            variant="primary"
            className="whitespace-nowrap text-center mr-0"
            icon={<FiCheck className="text-lg" />}
          />
        </>
      }
    >
      {loading && !preview ? <p className="py-6 text-center text-sm text-[rgb(var(--c-text-muted))]">{t('importFile.loading')}</p> : null}

      {blockers.map((b, i) => (
        <Notice key={`b${i}`} tone="danger">
          {say('blockers', b)}
        </Notice>
      ))}
      {warnings.map((w, i) => (
        <Notice key={`w${i}`} tone="warning">
          {say('warnings', w)}
        </Notice>
      ))}

      {needsWarehouse && (
        <div className="mb-3 w-full md:w-72">
          <label htmlFor="importPostWarehouse" className="text-sm text-[rgb(var(--c-text))]">
            {t('importFile.post.warehouse')}
          </label>
          <WarehouseDropdown
            id="importPostWarehouse"
            name="warehouse_id"
            warehouseDdl={warehouses}
            defaultValue={warehouseId}
            emptyLabel={t('importFile.post.pickWarehouse')}
            onChange={(e) => setWarehouseId(e.target.value)}
          />
        </div>
      )}

      {preview && (
        <div className="space-y-4">
          <section>
            <h3 className="mb-2 text-sm font-semibold text-[rgb(var(--c-text))]">{t('importFile.post.purchaseVoucher')}</h3>
            <LinesTable lines={purchaseLines} />
          </section>

          {journals.map((j, i) => (
            <section key={`${j.cost_id ?? i}`}>
              <h3 className="mb-2 text-sm font-semibold text-[rgb(var(--c-text))]">
                {t('importFile.post.costJournal', { type: t(`importFile.costTypes.${j.cost_type}`, j.cost_type) })}
                {!isLanded(j.cost_type) && <span className="ml-1 text-xs font-normal text-[rgb(var(--c-text-muted))]">({t('importFile.notLanded')})</span>}
              </h3>
              <LinesTable lines={Array.isArray(j.lines) ? j.lines : []} />
            </section>
          ))}

          <section>
            <h3 className="mb-2 text-sm font-semibold text-[rgb(var(--c-text))]">{t('importFile.post.stock')}</h3>
            <div className="overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
              <table className="w-full table-fixed text-sm text-left">
                <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
                  <tr>
                    <th className={th}>{t('importFile.product')}</th>
                    <th className={`${th} w-28 text-right`}>{t('importFile.qty')}</th>
                    <th className={`${th} w-40 text-right`}>{t('importFile.landedUnitCost')}</th>
                    <th className={`${th} w-40 text-right`}>{t('importFile.amountBdt')}</th>
                  </tr>
                </thead>
                <tbody>
                  {stock.map((s, i) => (
                    <tr key={`${s.item_id ?? i}`} className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                      <td className={td}>{s.product_name || `#${s.item_id}`}</td>
                      <td className={`${td} text-right`}>{fmt(s.qty)}</td>
                      <td className={`${td} text-right`}>{fmt(s.unit_cost)}</td>
                      <td className={`${td} text-right`}>{fmt(s.amount)}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-head))] font-semibold">
                    <td className={td} colSpan={3}>
                      {t('importFile.post.total')}
                    </td>
                    <td className={`${td} text-right`}>{fmt(round2(stock.reduce((sum, s) => sum + (Number(s.amount) || 0), 0)))}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <p
            className={`rounded px-3 py-2 text-sm font-semibold ${
              Math.abs(clearing) < 0.005 ? 'bg-[rgb(var(--c-success)/0.15)] text-[rgb(var(--c-success))]' : 'bg-[rgb(var(--c-danger)/0.12)] text-[rgb(var(--c-danger))]'
            }`}
          >
            {/* thousandSeparator writes '-' for a zero; this line exists to say "zero", so it says 0. */}
            {t('importFile.post.clearingAfter', { amount: Number(clearing) === 0 ? '0' : fmt(clearing) })}
          </p>
          <p className="text-xs text-[rgb(var(--c-text-muted))]">{t('importFile.post.clearingHint')}</p>
        </div>
      )}
    </ImportModal>
  );
};

/** Update sales prices: per item, the price now, the landed cost and a new price; only ticked rows are sent. */
export const ImportSalesPriceModal = ({
  fileId,
  items,
  onClose,
  onDone,
}: {
  fileId: string;
  items: ImportFileItem[];
  onClose: () => void;
  onDone: () => void;
}) => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const saved = items.filter((i) => i.id);
  const [rows, setRows] = useState(() =>
    saved.map((i) => ({ item_id: i.id, price: String(i.suggested_sales_price ?? ''), ticked: true })),
  );
  const [busy, setBusy] = useState(false);
  const ticked = rows.filter((r) => r.ticked && r.price !== '' && Number(r.price) >= 0);

  const patch = (index: number, changes: Partial<(typeof rows)[number]>) => setRows((list) => list.map((r, i) => (i === index ? { ...r, ...changes } : r)));

  const confirm = () => {
    setBusy(true);
    dispatch(updateImportSalesPrices({ id: fileId, items: ticked.map((r) => ({ item_id: r.item_id, sales_price: r.price })) }))
      .unwrap()
      .then((res: any) => {
        toast.success(t('importFile.price.updated', { count: Number(res?.updated) || ticked.length }));
        onDone();
      })
      .catch(fail)
      .finally(() => setBusy(false));
  };

  return (
    <ImportModal
      wide
      title={t('importFile.price.title')}
      onClose={onClose}
      footer={
        <>
          <ButtonLoading onClick={onClose} buttonLoading={false} label={t('importFile.close')} className="whitespace-nowrap text-center mr-0" icon={<FiX className="text-lg" />} />
          <ButtonLoading
            onClick={confirm}
            buttonLoading={busy}
            disabled={busy || !ticked.length}
            label={t('importFile.price.confirm', { count: ticked.length })}
            variant="primary"
            className="whitespace-nowrap text-center mr-0"
            icon={<FiCheck className="text-lg" />}
          />
        </>
      }
    >
      <div className="overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
        <table className="w-full text-sm text-left">
          <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
            <tr>
              <th className={th} />
              <th className={th}>{t('importFile.product')}</th>
              <th className={`${th} text-right`}>{t('importFile.price.current')}</th>
              <th className={`${th} text-right`}>{t('importFile.landedUnitCost')}</th>
              <th className={`${th} text-right`}>{t('importFile.suggestedPrice')}</th>
              <th className={th}>{t('importFile.price.newPrice')}</th>
            </tr>
          </thead>
          <tbody>
            {saved.map((item, index) => (
              <tr key={item.key} className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                <td className={`${td} py-3`}>
                  <input
                    type="checkbox"
                    checked={rows[index].ticked}
                    onChange={(e) => patch(index, { ticked: e.target.checked })}
                    aria-label={t('importFile.price.tick')}
                  />
                </td>
                <td className={`${td} py-2.5`}>{item.product_name || item.description || `#${item.id}`}</td>
                <td className={`${td} py-2.5 text-right`}>{fmt(item.sales_price)}</td>
                <td className={`${td} py-2.5 text-right`}>{fmt(item.landed_unit_cost_bdt)}</td>
                <td className={`${td} py-2.5 text-right`}>{fmt(item.suggested_sales_price)}</td>
                <td className={td}>
                  <div className="w-32">
                    <InputElement
                      id={`newPrice-${item.key}`}
                      name="sales_price"
                      type="number"
                      step="any"
                      placeholder=""
                      value={rows[index].price}
                      onChange={(e) => patch(index, { price: e.target.value })}
                      className="w-full"
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-[rgb(var(--c-text-muted))]">{t('importFile.price.hint')}</p>
    </ImportModal>
  );
};

/**
 * A cost that arrives after the post: one actual cost row, posted at once as
 * its own voucher. The units still in stock carry it; the sold ones already
 * left at their old cost.
 */
export const ImportLateCostModal = ({
  fileId,
  items,
  currency,
  fileFxRate,
  onClose,
  onDone,
}: {
  fileId: string;
  items: ImportFileItem[];
  currency: string;
  fileFxRate: string | number;
  onClose: () => void;
  onDone: () => void;
}) => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const [cost, setCost] = useState({
    cost_type: 'freight',
    currency: 'BDT',
    amount_foreign: '',
    fx_rate: '1',
    allocation: 'value',
    import_file_item_id: '',
    credit_coa4_id: '',
    credit_head_name: '',
    note: '',
    cost_date: trxTodayIso(),
  });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);
  const set = (changes: Partial<typeof cost>) => setCost((c) => ({ ...c, ...changes }));
  const savedItems = items.filter((i) => i.id);
  const nameOf = (itemId: any) => {
    const item = savedItems.find((i) => String(i.id) === String(itemId));
    return item ? item.product_name || item.description || `#${item.id}` : `#${itemId}`;
  };

  const valid = Number(cost.amount_foreign) > 0 && cost.credit_coa4_id && (cost.allocation !== 'direct' || cost.import_file_item_id) && (cost.currency === 'BDT' || Number(cost.fx_rate) > 0);

  const confirm = () => {
    setBusy(true);
    const { credit_head_name, ...rest } = cost;
    dispatch(
      addImportLateCost({
        id: fileId,
        cost: {
          ...rest,
          fx_rate: cost.currency === 'BDT' ? 1 : cost.fx_rate,
          import_file_item_id: cost.allocation === 'direct' ? cost.import_file_item_id : null,
          cost_date: cost.cost_date || null,
        },
      }),
    )
      .unwrap()
      .then((res: any) => {
        setResult(res ?? {});
        toast.success(t('importFile.late.added', { vrNo: String(res?.vr_no ?? '') }));
        onDone();
      })
      .catch(fail)
      .finally(() => setBusy(false));
  };

  const updates: any[] = Array.isArray(result?.layer_updates) ? result.layer_updates : [];

  return (
    <ImportModal
      title={t('importFile.late.title')}
      onClose={onClose}
      footer={
        <>
          <ButtonLoading onClick={onClose} buttonLoading={false} label={t('importFile.close')} className="whitespace-nowrap text-center mr-0" icon={<FiX className="text-lg" />} />
          {!result && (
            <ButtonLoading
              onClick={confirm}
              buttonLoading={busy}
              disabled={busy || !valid}
              label={t('importFile.late.confirm')}
              variant="primary"
              className="whitespace-nowrap text-center mr-0"
              icon={<FiCheck className="text-lg" />}
            />
          )}
        </>
      }
    >
      {!result ? (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <DropdownCommon
              id="lateCostType"
              name="cost_type"
              label={t('importFile.costType')}
              value={cost.cost_type}
              onChange={(e) => set({ cost_type: e.target.value })}
              data={IMPORT_COST_TYPES.map((type) => ({
                id: type,
                name: `${t(`importFile.costTypes.${type}`)}${isLanded(type) ? '' : ` (${t('importFile.notLanded')})`}`,
              }))}
            />
            <DropdownCommon
              id="lateCurrency"
              name="currency"
              label={t('importFile.currency')}
              value={cost.currency}
              onChange={(e) => set({ currency: e.target.value, fx_rate: e.target.value === 'BDT' ? '1' : String(fileFxRate || '') })}
              data={[{ id: 'BDT', name: 'BDT' }, ...(currency ? [{ id: currency, name: currency }] : [])]}
            />
            <InputElement
              id="lateAmount"
              name="amount_foreign"
              label={t('importFile.amount')}
              type="number"
              step="any"
              placeholder=""
              value={cost.amount_foreign}
              onChange={(e) => set({ amount_foreign: e.target.value })}
              className="w-full"
            />
            <InputElement
              id="lateFx"
              name="fx_rate"
              label={t('importFile.fxRate')}
              type="number"
              step="any"
              placeholder=""
              value={cost.currency === 'BDT' ? '1' : cost.fx_rate}
              disabled={cost.currency === 'BDT'}
              onChange={(e) => set({ fx_rate: e.target.value })}
              className="w-full"
            />
            <DropdownCommon
              id="lateAllocation"
              name="allocation"
              label={t('importFile.allocationLabel')}
              value={cost.allocation}
              onChange={(e) => set({ allocation: e.target.value, import_file_item_id: '' })}
              data={IMPORT_ALLOCATIONS.map((a) => ({ id: a, name: t(`importFile.allocations.${a}`) }))}
            />
            {cost.allocation === 'direct' ? (
              <DropdownCommon
                id="lateItem"
                name="import_file_item_id"
                label={t('importFile.item')}
                value={cost.import_file_item_id}
                onChange={(e) => set({ import_file_item_id: e.target.value })}
                data={[{ id: '', name: t('importFile.pickItem') }, ...savedItems.map((i) => ({ id: String(i.id), name: i.product_name || i.description || `#${i.id}` }))]}
              />
            ) : (
              <div />
            )}
            <div>
              <label className="text-sm text-[rgb(var(--c-text))]">{t('importFile.creditHead')}</label>
              <DdlMultiline
                id="lateCredit"
                name="credit_coa4_id"
                acType={''}
                value={cost.credit_coa4_id ? { value: cost.credit_coa4_id, label: cost.credit_head_name || `#${cost.credit_coa4_id}` } : null}
                onSelect={(option: any) => set({ credit_coa4_id: option?.value ? String(option.value) : '', credit_head_name: option?.label || '' })}
              />
            </div>
            <InputDatePicker
              id="lateDate"
              name="cost_date"
              label={t('importFile.costDate')}
              selectedDate={dateFromIso(cost.cost_date)}
              setSelectedDate={(d) => set({ cost_date: isoFromDate(d) })}
              setCurrentDate={() => undefined}
              isClearable
              className="w-full"
            />
            <div className="md:col-span-2">
              <InputElement id="lateNote" name="note" label={t('importFile.note')} placeholder="" value={cost.note} onChange={(e) => set({ note: e.target.value })} className="w-full" />
            </div>
          </div>
          <p className="mt-3 text-xs text-[rgb(var(--c-text-muted))]">{t(isLanded(cost.cost_type) ? 'importFile.late.hintLanded' : 'importFile.late.hintNonLanded')}</p>
        </>
      ) : (
        <>
          <p className="mb-3 text-sm text-[rgb(var(--c-text))]">{t('importFile.late.added', { vrNo: String(result?.vr_no ?? '') })}</p>
          {updates.length ? (
            <div className="overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
              <table className="w-full text-sm text-left">
                <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
                  <tr>
                    <th className={th}>{t('importFile.product')}</th>
                    <th className={`${th} text-right`}>{t('importFile.late.onHand')}</th>
                    <th className={`${th} text-right`}>{t('importFile.late.addedPerUnit')}</th>
                  </tr>
                </thead>
                <tbody>
                  {updates.map((u, i) => (
                    <tr key={`${u.item_id ?? i}`} className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                      <td className={td}>{nameOf(u.item_id)}</td>
                      <td className={`${td} text-right`}>{fmt(u.on_hand_qty)}</td>
                      <td className={`${td} text-right`}>{fmt(u.added_per_unit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-[rgb(var(--c-text-muted))]">{t('importFile.late.noLayers')}</p>
          )}
        </>
      )}
    </ImportModal>
  );
};

/** Unpost: a reason is required; the server's refusal is shown as it is sent. */
export const ImportUnpostModal = ({ fileId, onClose, onDone }: { fileId: string; onClose: () => void; onDone: () => void }) => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const confirm = () => {
    setBusy(true);
    dispatch(unpostImportFile({ id: fileId, reason: reason.trim() }))
      .unwrap()
      .then(() => {
        toast.success(t('importFile.unpost.done'));
        onDone();
      })
      .catch(fail)
      .finally(() => setBusy(false));
  };

  return (
    <ImportModal
      title={t('importFile.unpost.title')}
      onClose={onClose}
      footer={
        <>
          <ButtonLoading onClick={onClose} buttonLoading={false} label={t('importFile.close')} className="whitespace-nowrap text-center mr-0" icon={<FiX className="text-lg" />} />
          <ButtonLoading
            onClick={confirm}
            buttonLoading={busy}
            disabled={busy || !reason.trim()}
            label={t('importFile.unpost.confirm')}
            variant="danger"
            className="whitespace-nowrap text-center mr-0"
            icon={<FiCheck className="text-lg" />}
          />
        </>
      }
    >
      <p className="mb-3 text-sm text-[rgb(var(--c-text))]">{t('importFile.unpost.hint')}</p>
      <InputElement id="unpostReason" name="reason" label={t('importFile.unpost.reason')} placeholder="" value={reason} onChange={(e) => setReason(e.target.value)} className="w-full" />
    </ImportModal>
  );
};

/** The vouchers the file wrote. A number opens the app's own voucher print. */
export const ImportVouchersSection = ({ vouchers }: { vouchers: ImportVoucher[] }) => {
  const { t } = useTranslation('common');
  const registryRef = useRef<any>(null);
  const { handleVoucherPrint } = useVoucherPrint(registryRef);
  if (!vouchers.length) return null;
  return (
    <section className="mt-4">
      <h3 className="mb-2 text-sm font-semibold text-[rgb(var(--c-text))]">{t('importFile.vouchers.title')}</h3>
      <div className="overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
        <table className="w-full text-sm text-left">
          <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
            <tr>
              <th className={th}>{t('importFile.vouchers.role')}</th>
              <th className={th}>{t('importFile.vouchers.vrNo')}</th>
              <th className={th}>{t('importFile.date')}</th>
              <th className={`${th} text-right`}>{t('importFile.amount')}</th>
            </tr>
          </thead>
          <tbody>
            {vouchers.map((v) => (
              <tr key={v.main_trx_id} className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                <td className={td}>{t(`importFile.vouchers.roles.${v.role}`, v.role)}</td>
                <td className={td}>
                  <button
                    type="button"
                    onClick={() => handleVoucherPrint({ vr_no: v.vr_no, mtm_id: v.main_trx_id })}
                    className="inline-flex items-center gap-1 text-[rgb(var(--c-primary))] hover:underline"
                    title={t('importFile.vouchers.print')}
                  >
                    <FiPrinter className="shrink-0" />
                    {v.vr_no}
                  </button>
                </td>
                <td className={td}>{fmtDay(v.vr_date)}</td>
                <td className={`${td} text-right`}>{fmt(v.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <VoucherPrintRegistry ref={registryRef} rowsPerPage={12} fontSize={12} />
    </section>
  );
};
