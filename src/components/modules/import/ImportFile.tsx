import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useReactToPrint } from 'react-to-print';
import { FiArrowLeft, FiClock, FiCopy, FiCreditCard, FiDollarSign, FiFileText, FiGrid, FiLock, FiPackage, FiPlusCircle, FiPrinter, FiRefreshCcw, FiRotateCcw, FiSave, FiTrash2, FiTruck, FiUploadCloud } from 'react-icons/fi';
import { TAB_BAR, tabPill, TabLabel } from '../../utils/others/RouteTabs';
import { toast } from 'react-toastify';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import ConfirmModal from '../../utils/components/ConfirmModalProps';
import InputElement from '../../utils/fields/InputElement';
import InputDatePicker from '../../utils/fields/DatePicker';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import DdlMultiline from '../../utils/utils-functions/DdlMultiline';
import { hasPermission } from '../../utils/permissionChecker';
import routes from '../../services/appRoutes';
import {
  changeImportStatus,
  cloneImportFile,
  closeImportFile,
  destroyImportFile,
  estimateImportDuty,
  getImportFileDetails,
  getImportNextNo,
  saveImportCosts,
  saveImportItems,
  saveImportShipments,
  storeImportFile,
  updateImportFile,
} from './importSlice';
import {
  IMPORT_CURRENCIES,
  IMPORT_INCOTERMS,
  IMPORT_LOCKED_STATUSES,
  IMPORT_PAYMENT_TERMS,
  IMPORT_SETTABLE_STATUSES,
  IMPORT_STATUSES,
  dateFromIso,
  fmt,
  fmtDay,
  isoFromDate,
} from './importConstants';
import { computeLanded, itemAmounts } from './landedCost';
import type {
  ImportAlert,
  ImportChecklistRow,
  ImportCost,
  ImportDocument,
  ImportDue,
  ImportEvent,
  ImportFileHeader,
  ImportFileItem,
  ImportPayment,
  ImportShipment,
  ImportVoucher,
} from './importTypes';
import ImportItemsTab from './ImportItemsTab';
import ImportCostsTab from './ImportCostsTab';
import ImportTimelineTab from './ImportTimelineTab';
import ImportStageStepper from './ImportStageStepper';
import ImportSummaryPanel from './ImportSummaryPanel';
import ImportShipmentsTab, { overShipped } from './ImportShipmentsTab';
import ImportDocumentsTab from './ImportDocumentsTab';
import { ImportStatusChip } from './ImportFiles';
import { ImportLateCostModal, ImportPostPreviewModal, ImportSalesPriceModal, ImportUnpostModal, ImportVouchersSection } from './ImportPostModals';
import { withImportGate } from './ImportGate';
import ImportPaymentsTab from './ImportPaymentsTab';

const HEADER_FIELDS: (keyof ImportFileHeader)[] = [
  'supplier_party_id',
  'country',
  'port_of_loading',
  'port_of_discharge',
  'incoterm',
  'currency',
  'fx_rate',
  'pi_no',
  'pi_date',
  'lc_no',
  'lc_bank_coa4_id',
  'lc_date',
  'lc_expiry_date',
  'last_shipment_date',
  'lc_margin_percent',
  'payment_terms',
  'usance_days',
  'clearing_agent_party_id',
  'margin_percent',
  'remarks',
];

const emptyHeader = (): ImportFileHeader => ({
  file_no: '',
  status: 'draft',
  supplier_party_id: '',
  supplier_name: '',
  country: '',
  port_of_loading: '',
  port_of_discharge: '',
  incoterm: 'FOB',
  currency: 'USD',
  fx_rate: '',
  pi_no: '',
  pi_date: '',
  lc_no: '',
  lc_bank_coa4_id: '',
  lc_bank_name: '',
  lc_date: '',
  lc_expiry_date: '',
  last_shipment_date: '',
  lc_margin_percent: '',
  payment_terms: 'at_sight',
  usance_days: '',
  clearing_agent_party_id: '',
  clearing_agent_name: '',
  margin_percent: '',
  remarks: '',
});

const str = (v: any) => (v === null || v === undefined ? '' : String(v));
const newKey = () => `${Date.now()}${Math.random().toString(36).slice(2, 8)}`;

type Tab = 'overview' | 'items' | 'shipments' | 'costs' | 'documents' | 'payments' | 'timeline';

/**
 * Import File: one shipment from PI to clearing. The header, the goods, the
 * costs (estimate, then actual) and what happened, with the landed cost worked
 * out live beside every tab. Read-only once posted or closed.
 */
const ImportFile = () => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const { id: paramId } = useParams();
  const permissions = useSelector((s: any) => s.settings?.data?.permissions ?? []);

  const [fileId, setFileId] = useState<string | undefined>(paramId);
  const [header, setHeader] = useState<ImportFileHeader>(emptyHeader);
  const [items, setItemsState] = useState<ImportFileItem[]>([]);
  const [costs, setCostsState] = useState<ImportCost[]>([]);
  const [events, setEvents] = useState<ImportEvent[]>([]);
  const [stageDates, setStageDates] = useState<Record<string, string>>({});
  const [shipments, setShipmentsState] = useState<ImportShipment[]>([]);
  const [shipmentsDirty, setShipmentsDirty] = useState(false);
  const [documents, setDocuments] = useState<ImportDocument[]>([]);
  const [checklist, setChecklist] = useState<ImportChecklistRow[]>([]);
  const [alerts, setAlerts] = useState<ImportAlert[]>([]);
  const [skippedItems, setSkippedItems] = useState<any[]>([]);
  const [nextNo, setNextNo] = useState('');
  const [tab, setTab] = useState<Tab>('overview');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string>('');
  const [newStatus, setNewStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  // The lowest stage the file's shipments allow ('' when none holds it).
  const [statusFloor, setStatusFloor] = useState('');
  // Phase 3: what the post wrote, and which post-stage dialog is open.
  const [vouchers, setVouchers] = useState<ImportVoucher[]>([]);
  const [postedAt, setPostedAt] = useState('');
  const [serverLanded, setServerLanded] = useState<number | null>(null);
  const [dialog, setDialog] = useState<'' | 'post' | 'price' | 'late' | 'unpost'>('');
  // Which action waits on the confirm box (the app's own, never window.confirm).
  const [ask, setAsk] = useState<'' | 'delete' | 'duty' | 'close'>('');
  // Phase 4: payments and what is still owed.
  const [payments, setPayments] = useState<ImportPayment[]>([]);
  const [due, setDue] = useState<ImportDue | null>(null);
  // The address names a file that does not open (gone, or another branch's).
  const [missing, setMissing] = useState(false);
  const idempotencyKey = useRef(newKey());
  const printRef = useRef<HTMLDivElement>(null);

  const setItems = (updater: (list: ImportFileItem[]) => ImportFileItem[]) => setItemsState(updater);
  const setCosts = (updater: (list: ImportCost[]) => ImportCost[]) => setCostsState(updater);
  const setShipments = (updater: (list: ImportShipment[]) => ImportShipment[]) => {
    setShipmentsState(updater);
    setShipmentsDirty(true);
  };
  const setField = (field: keyof ImportFileHeader, value: any) => setHeader((h) => ({ ...h, [field]: value }));

  const fail = (message: any) => {
    if (message) toast.error(String(message));
  };

  /** Resolves with the file's status as loaded ('' when the load failed). */
  const load = (id: string): Promise<string> => {
    setLoading(true);
    let loadedStatus = '';
    return dispatch(getImportFileDetails(id))
      .unwrap()
      .then((data: any) => {
        const file = data?.file ?? {};
        const base = emptyHeader();
        const next: any = { ...base, id: file.id };
        loadedStatus = str(file.status);
        (Object.keys(base) as (keyof ImportFileHeader)[]).forEach((k) => {
          next[k] = str(file[k]) || (k === 'status' ? 'draft' : '');
        });
        ['pi_date', 'lc_date', 'lc_expiry_date', 'last_shipment_date'].forEach((k) => (next[k] = next[k].slice(0, 10)));
        setHeader(next);
        // An item at the file's own rate follows the file's rate when it changes.
        setItemsState(
          (Array.isArray(data?.items) ? data.items : []).map((i: any) => ({
            id: i.id,
            key: `i${i.id}`,
            product_id: str(i.product_id),
            product_name: str(i.product_name),
            product_code: str(i.product_code),
            hs_code: str(i.hs_code),
            description: str(i.description),
            qty: str(i.qty),
            unit: str(i.unit),
            weight_per_unit: Number(i.weight_per_unit) ? str(i.weight_per_unit) : '',
            unit_price_foreign: str(i.unit_price_foreign),
            // One rate per file: the server prices every item at the file's rate.
            fx_rate: '',
            landed_unit_cost_bdt: str(i.landed_unit_cost_bdt),
            sales_price: str(i.sales_price ?? i.product_sales_price),
            suggested_sales_price: str(i.suggested_sales_price),
          })),
        );
        setCostsState(
          (Array.isArray(data?.costs) ? data.costs : []).map((c: any) => ({
            id: c.id,
            key: `c${c.id}`,
            import_file_item_id: str(c.import_file_item_id),
            item_label: str(c.item_label),
            cost_type: str(c.cost_type),
            kind: str(c.kind) || 'estimate',
            currency: str(c.currency) || 'BDT',
            amount_foreign: str(c.amount_foreign),
            fx_rate: str(c.fx_rate),
            allocation: str(c.allocation) || 'value',
            credit_coa4_id: str(c.credit_coa4_id),
            credit_head_name: str(c.credit_head_name),
            note: str(c.note),
            cost_date: str(c.cost_date).slice(0, 10),
            source: str(c.source),
          })),
        );
        setShipmentsState(
          (Array.isArray(data?.shipments) ? data.shipments : []).map((s: any) => {
            const qty: ImportShipment['qty'] = {};
            (Array.isArray(s.items) ? s.items : []).forEach((q: any) => {
              qty[str(q.import_file_item_id)] = {
                shipped_qty: str(q.shipped_qty),
                received_qty: str(q.received_qty),
                short_qty: str(q.short_qty),
                damaged_qty: str(q.damaged_qty),
              };
            });
            const day = (v: any) => str(v).slice(0, 10);
            return {
              id: s.id,
              key: `s${s.id}`,
              bl_no: str(s.bl_no),
              container_no: str(s.container_no),
              shipping_line: str(s.shipping_line),
              vessel: str(s.vessel),
              shipment_date: day(s.shipment_date),
              eta: day(s.eta),
              arrival_date: day(s.arrival_date),
              free_time_until: day(s.free_time_until),
              remarks: str(s.remarks),
              qty,
            };
          }),
        );
        setShipmentsDirty(false);
        setDocuments(Array.isArray(data?.documents) ? data.documents : []);
        setChecklist(Array.isArray(data?.checklist) ? data.checklist : []);
        setAlerts(Array.isArray(data?.alerts) ? data.alerts : []);
        setEvents(Array.isArray(data?.events) ? data.events : []);
        setStageDates(data?.stage_dates && typeof data.stage_dates === 'object' ? data.stage_dates : {});
        setVouchers(Array.isArray(data?.vouchers) ? data.vouchers : []);
        setPostedAt(str(data?.posted_at ?? file.posted_at));
        setServerLanded(data?.totals?.landed_bdt === undefined || data?.totals?.landed_bdt === null ? null : Number(data.totals.landed_bdt));
        setPayments(Array.isArray(data?.payments) ? data.payments : []);
        setDue(data?.due && typeof data.due === 'object' ? data.due : null);
        setStatusFloor(str(data?.status_floor));
      })
      .catch(fail)
      .finally(() => setLoading(false))
      .then(() => loadedStatus);
  };

  useEffect(() => {
    setFileId(paramId);
    setTab('overview');
    setSkippedItems([]);
    setDialog('');
    setMissing(false);
    if (paramId) {
      load(paramId).then((status) => !status && setMissing(true));
    } else {
      setHeader(emptyHeader());
      setItemsState([]);
      setCostsState([]);
      setEvents([]);
      setStageDates({});
      setShipmentsState([]);
      setShipmentsDirty(false);
      setDocuments([]);
      setChecklist([]);
      setAlerts([]);
      setVouchers([]);
      setPostedAt('');
      setServerLanded(null);
      setPayments([]);
      setDue(null);
      idempotencyKey.current = newKey();
      dispatch(getImportNextNo())
        .unwrap()
        .then((data: any) => setNextNo(str(data?.file_no)))
        .catch(() => setNextNo(''));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramId]);

  const canCreate = hasPermission(permissions, 'import.file.create');
  const canEdit = hasPermission(permissions, 'import.file.edit');
  const canCost = hasPermission(permissions, 'import.cost.edit');
  const canDocs = hasPermission(permissions, 'import.document.manage');
  const canPost = hasPermission(permissions, 'import.stock.post');
  const canUnpost = hasPermission(permissions, 'import.stock.unpost');
  const canPay = hasPermission(permissions, 'import.payment.manage');
  const isPosted = header.status === 'posted';
  const locked = IMPORT_LOCKED_STATUSES.includes(header.status);
  const headerReadOnly = locked || (fileId ? !canEdit : !canCreate);
  const itemsReadOnly = locked || (fileId ? !canEdit : !canCreate);
  const costsReadOnly = locked || !canCost;

  // The landed cost, live from what is on screen.
  const computed = useMemo(() => {
    const priced = items.map((i) => ({ ...i, ...itemAmounts({ ...i, fx_rate: '' }, header.fx_rate) }));
    // A posted/closed file counts actual costs only, as the server does.
    return computeLanded(priced, costs, header.margin_percent, header.status);
  }, [items, costs, header.fx_rate, header.margin_percent, header.status]);

  const save = async () => {
    const sendShipments = Boolean(fileId) && shipmentsDirty && !itemsReadOnly;
    if (sendShipments) {
      const over = overShipped(shipments, items);
      if (over.length) {
        toast.error(t('importFile.overShippedSave', { products: over.map((i) => i.product_name || i.description || `#${i.id}`).join(', ') }));
        setTab('shipments');
        return;
      }
    }
    setBusy('save');
    const wasNew = !fileId;
    const statusBefore = header.status;
    let id = fileId;
    const headerPayload: Record<string, any> = {};
    HEADER_FIELDS.forEach((f) => (headerPayload[f] = header[f]));

    try {
      if (!id) {
        const res = await dispatch(storeImportFile({ ...headerPayload, file_no: '', idempotency_key: idempotencyKey.current })).unwrap();
        id = String(res?.id);
        // From here a retry updates this file rather than opening a second one.
        setFileId(id);
      } else if (!headerReadOnly) {
        await dispatch(updateImportFile({ id, ...headerPayload })).unwrap();
      }

      if (!itemsReadOnly && (!wasNew || items.length)) {
        await dispatch(
          saveImportItems({
            id,
            items: items.map((i) => ({
              ...(i.id ? { id: i.id } : {}),
              product_id: i.product_id,
              hs_code: i.hs_code,
              description: i.description,
              qty: i.qty,
              unit: i.unit,
              weight_per_unit: i.weight_per_unit === '' ? null : i.weight_per_unit,
              unit_price_foreign: i.unit_price_foreign,
              fx_rate: null, // the file's rate; the server forces it
            })),
          }),
        ).unwrap();
      }

      if (!costsReadOnly && (!wasNew || costs.length)) {
        await dispatch(
          saveImportCosts({
            id,
            costs: costs.map((c) => ({
              ...(c.id ? { id: c.id } : {}),
              cost_type: c.cost_type,
              kind: c.kind,
              currency: c.currency,
              amount_foreign: c.amount_foreign,
              fx_rate: c.currency === 'BDT' ? 1 : c.fx_rate,
              allocation: c.allocation,
              import_file_item_id: c.allocation === 'direct' ? c.import_file_item_id || null : null,
              credit_coa4_id: c.credit_coa4_id || null,
              note: c.note,
              cost_date: c.cost_date || null,
              // Kept so an HS estimate row stays marked after a plain save.
              source: c.source || null,
            })),
          }),
        ).unwrap();
      }

      if (sendShipments) {
        // Only saved items can be shipped, and only those still on the file.
        const itemIds = new Set(items.filter((i) => i.id).map((i) => String(i.id)));
        await dispatch(
          saveImportShipments({
            id: id as string,
            shipments: shipments.map((s) => ({
              ...(s.id ? { id: s.id } : {}),
              bl_no: s.bl_no,
              container_no: s.container_no,
              shipping_line: s.shipping_line,
              vessel: s.vessel,
              shipment_date: s.shipment_date || null,
              eta: s.eta || null,
              arrival_date: s.arrival_date || null,
              free_time_until: s.free_time_until || null,
              remarks: s.remarks,
              items: Object.entries(s.qty)
                .filter(([itemId, q]) => itemIds.has(itemId) && Number(q.shipped_qty) > 0)
                .map(([itemId, q]) => ({
                  import_file_item_id: Number(itemId),
                  shipped_qty: q.shipped_qty,
                  received_qty: q.received_qty === '' ? null : q.received_qty,
                  short_qty: q.short_qty === '' ? 0 : q.short_qty,
                  damaged_qty: q.damaged_qty === '' ? 0 : q.damaged_qty,
                })),
            })),
          }),
        ).unwrap();
      }

      toast.success(t('importFile.saved'));
      if (wasNew) navigate(routes.import_file_edit.replace(':id', String(id)), { replace: true });
      else {
        // Saving shipments may move the file on by itself (shipped, arrived).
        const statusAfter = await load(String(id));
        if (statusAfter && statusAfter !== statusBefore) {
          toast.info(t('importFile.statusAuto', { status: t(`importFile.status.${statusAfter}`, statusAfter) }));
        }
      }
    } catch (message) {
      fail(message);
    } finally {
      setBusy('');
    }
  };

  const clone = () => {
    if (!fileId) return;
    setBusy('clone');
    dispatch(cloneImportFile(fileId))
      .unwrap()
      .then((res: any) => {
        toast.success(t('importFile.cloned', { fileNo: str(res?.file_no) }));
        navigate(routes.import_file_edit.replace(':id', String(res?.id)));
      })
      .catch(fail)
      .finally(() => setBusy(''));
  };

  const remove = () => {
    setAsk('');
    if (!fileId) return;
    setBusy('delete');
    dispatch(destroyImportFile(fileId))
      .unwrap()
      .then(() => {
        toast.success(t('importFile.deleted'));
        navigate(routes.import_file_list);
      })
      .catch(fail)
      .finally(() => setBusy(''));
  };

  const changeStatus = () => {
    if (!fileId || !newStatus) return;
    setBusy('status');
    dispatch(changeImportStatus({ id: fileId, status: newStatus, note: statusNote || undefined }))
      .unwrap()
      .then(() => {
        toast.success(t('importFile.statusChanged'));
        setNewStatus('');
        setStatusNote('');
        load(fileId);
      })
      .catch(fail)
      .finally(() => setBusy(''));
  };

  // After an upload or a delete only the papers change; what is typed elsewhere on screen stays.
  const refreshDocuments = () => {
    if (!fileId) return;
    dispatch(getImportFileDetails(fileId))
      .unwrap()
      .then((data: any) => {
        setDocuments(Array.isArray(data?.documents) ? data.documents : []);
        setChecklist(Array.isArray(data?.checklist) ? data.checklist : []);
        setAlerts(Array.isArray(data?.alerts) ? data.alerts : []);
        setEvents(Array.isArray(data?.events) ? data.events : []);
      })
      .catch(fail);
  };

  // After a payment or a cancel: only the money side is read again; typing elsewhere stays.
  const refreshPayments = () => {
    if (!fileId) return;
    dispatch(getImportFileDetails(fileId))
      .unwrap()
      .then((data: any) => {
        setPayments(Array.isArray(data?.payments) ? data.payments : []);
        setDue(data?.due && typeof data.due === 'object' ? data.due : null);
        setVouchers(Array.isArray(data?.vouchers) ? data.vouchers : []);
        setAlerts(Array.isArray(data?.alerts) ? data.alerts : []);
        setEvents(Array.isArray(data?.events) ? data.events : []);
      })
      .catch(fail);
  };

  const estimateDuty = () => {
    setAsk('');
    if (!fileId) return;
    setBusy('duty');
    dispatch(estimateImportDuty(fileId))
      .unwrap()
      .then((res: any) => {
        setSkippedItems(Array.isArray(res?.skipped_items) ? res.skipped_items : []);
        toast.success(t('importFile.dutyEstimated', { count: Number(res?.created) || 0 }));
        return load(fileId);
      })
      .catch(fail)
      .finally(() => setBusy(''));
  };

  const closeFile = () => {
    setAsk('');
    if (!fileId) return;
    setBusy('close');
    dispatch(closeImportFile({ id: fileId }))
      .unwrap()
      .then(() => {
        toast.success(t('importFile.closed'));
        return load(fileId);
      })
      .catch(fail)
      .finally(() => setBusy(''));
  };

  // After a post-stage action: close the dialog and read the file again.
  const afterDialog = (keepOpen = false) => {
    if (!keepOpen) setDialog('');
    if (fileId) load(fileId);
  };

  const handlePrint = useReactToPrint({ contentRef: printRef, documentTitle: header.file_no || 'Import File' });

  const currentIndex = IMPORT_STATUSES.indexOf(header.status as any);
  // Stages below the floor are not offered; a step back needs a reason.
  const floorIndex = statusFloor ? IMPORT_STATUSES.indexOf(statusFloor as any) : -1;
  const movingBack = !!newStatus && IMPORT_STATUSES.indexOf(newStatus as any) < currentIndex;
  const reasonMissing = movingBack && !statusNote.trim();
  // dd/mm/yyyy in every language (owner's rule).
  const shortDate = (iso?: string) => fmtDay(iso);

  const dateField = (field: keyof ImportFileHeader, label: string) => (
    <InputDatePicker
      id={`import-${field}`}
      name={field}
      label={label}
      selectedDate={dateFromIso(header[field] as string)}
      setSelectedDate={(d) => setField(field, isoFromDate(d))}
      setCurrentDate={() => undefined}
      disabled={headerReadOnly}
      isClearable={!headerReadOnly}
      className="w-full"
    />
  );

  const textField = (field: keyof ImportFileHeader, label: string, type = 'text') => (
    <InputElement
      id={`import-${field}`}
      name={field}
      label={label}
      type={type}
      step={type === 'number' ? 'any' : undefined}
      placeholder=""
      value={str(header[field])}
      disabled={headerReadOnly}
      onChange={(e) => setField(field, e.target.value)}
      className="w-full"
    />
  );

  const partyField = (field: 'supplier_party_id' | 'clearing_agent_party_id' | 'lc_bank_coa4_id', nameField: keyof ImportFileHeader, label: string, acType: string) => (
    <div>
      <label className="text-sm text-[rgb(var(--c-text))]">{label}</label>
      <DdlMultiline
        id={`import-${field}`}
        name={field}
        acType={acType}
        isDisabled={headerReadOnly}
        value={header[field] ? { value: header[field], label: str(header[nameField]) || `#${header[field]}` } : null}
        onSelect={(option: any) =>
          setHeader((h) => ({ ...h, [field]: option?.value ? String(option.value) : '', [nameField]: option?.label || '' }))
        }
      />
    </div>
  );

  const title = fileId ? header.file_no : nextNo || t('importFile.newFile');

  if (missing) {
    return (
      <div className="pb-6">
        <HelmetTitle title={t('importFile.editTitle')} />
        <section className="mx-auto mt-10 max-w-lg rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-6 text-center">
          <h1 className="mb-1 text-base font-semibold text-[rgb(var(--c-text))]">{t('importFile.notFound.title')}</h1>
          <p className="mb-4 text-sm text-[rgb(var(--c-text-muted))]">{t('importFile.notFound.hint')}</p>
          <div className="flex justify-center">
            <ButtonLoading
              onClick={() => navigate(routes.import_file_list)}
              buttonLoading={false}
              label={t('importFile.backToList')}
              className="whitespace-nowrap text-center mr-0"
              icon={<FiArrowLeft className="text-lg" />}
            />
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="pb-6">
      <HelmetTitle title={fileId ? t('importFile.editTitle') : t('importFile.newTitle')} />

      {/* ---- Title line, actions and the stage line ---- */}
      <section className="mb-4 rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className={`text-xl font-semibold ${fileId ? 'text-[rgb(var(--c-text))]' : 'text-[rgb(var(--c-text-muted))]'}`}>{title}</h1>
            <ImportStatusChip status={header.status} />
            <span className="text-sm text-[rgb(var(--c-text-muted))]">
              {[header.supplier_name && `${header.supplier_name}${header.country ? ` (${header.country})` : ''}`, header.fx_rate && `${header.currency} @ ${header.fx_rate}`]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLoading
              onClick={() => navigate(routes.import_file_list)}
              buttonLoading={false}
              label={t('importFile.backToList')}
              className="whitespace-nowrap text-center mr-0"
              icon={<FiArrowLeft className="text-lg" />}
            />
            {!(headerReadOnly && itemsReadOnly && costsReadOnly) && (
              <ButtonLoading
                onClick={save}
                buttonLoading={busy === 'save'}
                disabled={!!busy || loading}
                label={t('importFile.save')}
                variant="primary"
                className="whitespace-nowrap text-center mr-0"
                icon={<FiSave className="text-lg" />}
              />
            )}
            {fileId && canCreate && (
              <ButtonLoading
                onClick={clone}
                buttonLoading={busy === 'clone'}
                disabled={!!busy}
                label={t('importFile.clone')}
                className="whitespace-nowrap text-center mr-0"
                icon={<FiCopy className="text-lg" />}
              />
            )}
            <ButtonLoading
              // A saved file prints as its Landed Cost Sheet; a new one has only the summary.
              onClick={() => (fileId ? navigate(`${routes.import_report_landed_cost}?file=${fileId}`) : handlePrint())}
              buttonLoading={false}
              label={t('importFile.print')}
              className="whitespace-nowrap text-center mr-0"
              icon={<FiPrinter className="text-lg" />}
            />
            {fileId && canPost && header.status === 'cleared' && (
              <ButtonLoading
                onClick={() => setDialog('post')}
                buttonLoading={busy === 'post'}
                disabled={!!busy || loading}
                label={t('importFile.post.button')}
                variant="primary"
                className="whitespace-nowrap text-center mr-0"
                icon={<FiUploadCloud className="text-lg" />}
              />
            )}
            {fileId && canCost && isPosted && (
              <ButtonLoading
                onClick={() => setDialog('late')}
                buttonLoading={busy === 'late'}
                disabled={!!busy || loading}
                label={t('importFile.late.button')}
                className="whitespace-nowrap text-center mr-0"
                icon={<FiPlusCircle className="text-lg" />}
              />
            )}
            {fileId && canEdit && IMPORT_LOCKED_STATUSES.includes(header.status) && items.some((i) => i.id) && (
              <ButtonLoading
                onClick={() => setDialog('price')}
                buttonLoading={busy === 'price'}
                disabled={!!busy || loading}
                label={t('importFile.price.button')}
                className="whitespace-nowrap text-center mr-0"
                icon={<FiDollarSign className="text-lg" />}
              />
            )}
            {fileId && canEdit && isPosted && (
              <ButtonLoading
                onClick={() => setAsk('close')}
                buttonLoading={busy === 'close'}
                disabled={!!busy || loading}
                label={t('importFile.closeFile')}
                className="whitespace-nowrap text-center mr-0"
                icon={<FiLock className="text-lg" />}
              />
            )}
            {fileId && canUnpost && isPosted && (
              <ButtonLoading
                onClick={() => setDialog('unpost')}
                buttonLoading={busy === 'unpost'}
                disabled={!!busy || loading}
                label={t('importFile.unpost.button')}
                variant="danger"
                className="whitespace-nowrap text-center mr-0"
                icon={<FiRotateCcw className="text-lg" />}
              />
            )}
            {fileId && canCreate && header.status === 'draft' && (
              <ButtonLoading
                onClick={() => setAsk('delete')}
                buttonLoading={busy === 'delete'}
                disabled={!!busy}
                label={t('importFile.delete')}
                variant="danger"
                className="whitespace-nowrap text-center mr-0"
                icon={<FiTrash2 className="text-lg" />}
              />
            )}
          </div>
        </div>

        <ImportStageStepper status={header.status} stageDates={stageDates} />

        {fileId && canEdit && !locked && (
          <div className="mt-3 grid grid-cols-1 items-end gap-2 border-t border-[rgb(var(--c-border))] pt-3 md:grid-cols-[12rem_1fr_auto]">
            <DropdownCommon
              id="importNewStatus"
              name="newStatus"
              label={t('importFile.changeStatusTo')}
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              data={[
                { id: '', name: t('importFile.pickStatus') },
                ...IMPORT_SETTABLE_STATUSES.filter((s) => s !== header.status && IMPORT_STATUSES.indexOf(s) >= floorIndex).map((s) => ({ id: s, name: t(`importFile.status.${s}`) })),
              ]}
            />
            <InputElement
              id="importStatusNote"
              name="statusNote"
              label={movingBack ? t('importFile.statusReason') : t('importFile.statusNote')}
              placeholder=""
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              className="w-full"
            />
            <ButtonLoading
              onClick={changeStatus}
              buttonLoading={busy === 'status'}
              disabled={!newStatus || reasonMissing || !!busy}
              label={t('importFile.changeStatus')}
              className="whitespace-nowrap text-center mr-0"
              icon={<FiRefreshCcw className="text-lg" />}
            />
          </div>
        )}
        {fileId && canEdit && !locked && (movingBack || statusFloor) && (
          <p className={`mt-1 text-xs ${reasonMissing ? 'text-[rgb(var(--c-danger))]' : 'text-[rgb(var(--c-text-muted))]'}`}>
            {[
              movingBack ? t('importFile.statusBackHint') : '',
              statusFloor ? t('importFile.statusFloorHint', { status: t(`importFile.status.${statusFloor}`) }) : '',
            ]
              .filter(Boolean)
              .join(' ')}
          </p>
        )}
        {locked && <p className="mt-3 text-sm text-[rgb(var(--c-text-muted))]">{t('importFile.lockedHint')}</p>}
      </section>

      {/* ---- Tabs beside the always-visible summary ---- */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="order-2 min-w-0 xl:order-1">
          {/* The app's own in-page tab look (TAB_BAR + tabPill from RouteTabs,
              shared for exactly this): the glowing pill of Cash Book / Daily
              Account Book. An invisible bold copy keeps each tab at its bold
              width, so the active one never nudges its neighbours. */}
          <nav role="tablist" aria-label={t('importFile.editTitle')} className={TAB_BAR}>
            {(
              [
                ['overview', <FiGrid />],
                ['items', <FiPackage />],
                ['shipments', <FiTruck />],
                ['costs', <FiDollarSign />],
                ['documents', <FiFileText />],
                ['payments', <FiCreditCard />],
                ['timeline', <FiClock />],
              ] as [Tab, React.ReactNode][]
            ).map(([key, icon]) => {
              const active = tab === key;
              const label = t(`importFile.tabs.${key}`);
              return (
                <button key={key} type="button" role="tab" aria-selected={active} onClick={() => setTab(key)} className={tabPill(active)}>
                  <span aria-hidden className={`shrink-0 text-base ${active ? '' : 'opacity-70'}`}>{icon}</span>
                  <TabLabel>{label}</TabLabel>
                </button>
              );
            })}
          </nav>

          <section className="rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4">
            {tab === 'overview' && (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                <InputElement
                  id="import-file_no"
                  name="file_no"
                  label={t('importFile.fileNo')}
                  placeholder=""
                  value={fileId ? header.file_no : nextNo}
                  disabled
                  description={fileId ? undefined : t('importFile.fileNoHint')}
                  onChange={() => undefined}
                  className="w-full"
                />
                {partyField('supplier_party_id', 'supplier_name', t('importFile.supplier'), '3')}
                {textField('country', t('importFile.country'))}
                <DropdownCommon
                  id="import-incoterm"
                  name="incoterm"
                  label={t('importFile.incoterm')}
                  value={header.incoterm}
                  disabled={headerReadOnly}
                  onChange={(e) => setField('incoterm', e.target.value)}
                  data={IMPORT_INCOTERMS.map((x) => ({ id: x, name: x }))}
                />
                {textField('port_of_loading', t('importFile.portOfLoading'))}
                {textField('port_of_discharge', t('importFile.portOfDischarge'))}
                <DropdownCommon
                  id="import-currency"
                  name="currency"
                  label={t('importFile.currency')}
                  value={header.currency}
                  disabled={headerReadOnly}
                  onChange={(e) => setField('currency', e.target.value)}
                  data={IMPORT_CURRENCIES.map((x) => ({ id: x, name: x }))}
                />
                {textField('fx_rate', t('importFile.fxRate'), 'number')}
                {textField('pi_no', t('importFile.piNo'))}
                {dateField('pi_date', t('importFile.piDate'))}
                {textField('lc_no', t('importFile.lcNo'))}
                {partyField('lc_bank_coa4_id', 'lc_bank_name', t('importFile.lcBank'), '')}
                {dateField('lc_date', t('importFile.lcDate'))}
                {dateField('lc_expiry_date', t('importFile.lcExpiry'))}
                {dateField('last_shipment_date', t('importFile.lastShipment'))}
                {textField('lc_margin_percent', t('importFile.lcMarginPercent'), 'number')}
                <DropdownCommon
                  id="import-payment_terms"
                  name="payment_terms"
                  label={t('importFile.paymentTerms')}
                  value={header.payment_terms}
                  disabled={headerReadOnly}
                  onChange={(e) => setField('payment_terms', e.target.value)}
                  data={IMPORT_PAYMENT_TERMS.map((x) => ({ id: x, name: t(`importFile.paymentTermsList.${x}`) }))}
                />
                {header.payment_terms === 'usance' && textField('usance_days', t('importFile.usanceDays'), 'number')}
                {partyField('clearing_agent_party_id', 'clearing_agent_name', t('importFile.clearingAgent'), '3')}
                <InputElement
                  id="import-margin_percent"
                  name="margin_percent"
                  label={t('importFile.marginPercent')}
                  type="number"
                  step="any"
                  placeholder=""
                  value={str(header.margin_percent)}
                  disabled={headerReadOnly}
                  description={t('importFile.marginHint')}
                  onChange={(e) => setField('margin_percent', e.target.value)}
                  className="w-full"
                />
                <div className="md:col-span-2 lg:col-span-4">{textField('remarks', t('importFile.remarks'))}</div>
                <div className="md:col-span-2 lg:col-span-4">
                  <ImportVouchersSection vouchers={vouchers} />
                </div>
              </div>
            )}

            {tab === 'items' && (
              <ImportItemsTab
                items={items}
                setItems={setItems}
                fileFxRate={header.fx_rate}
                currency={header.currency}
                landed={computed.rows}
                readOnly={itemsReadOnly}
              />
            )}

            {tab === 'costs' && (
              <ImportCostsTab
                costs={costs}
                setCosts={setCosts}
                items={items}
                currency={header.currency}
                fileFxRate={header.fx_rate}
                readOnly={costsReadOnly}
                onEstimateDuty={fileId ? () => setAsk('duty') : undefined}
                estimating={busy === 'duty'}
                skippedItems={skippedItems}
              />
            )}

            {tab === 'shipments' &&
              (fileId ? (
                <ImportShipmentsTab shipments={shipments} setShipments={setShipments} items={items} readOnly={itemsReadOnly} />
              ) : (
                <p className="py-6 text-center text-sm text-[rgb(var(--c-text-muted))]">{t('importFile.saveFirst')}</p>
              ))}

            {tab === 'documents' && (
              <ImportDocumentsTab
                fileId={fileId}
                documents={documents}
                checklist={checklist}
                shipments={shipments}
                canManage={canDocs}
                onChanged={refreshDocuments}
              />
            )}

            {tab === 'payments' &&
              (fileId ? (
                <ImportPaymentsTab
                  fileId={fileId}
                  payments={payments}
                  currency={header.currency}
                  fileFxRate={header.fx_rate}
                  lcBankId={header.lc_bank_coa4_id}
                  canManage={canPay}
                  onChanged={refreshPayments}
                />
              ) : (
                <p className="py-6 text-center text-sm text-[rgb(var(--c-text-muted))]">{t('importFile.saveFirst')}</p>
              ))}

            {tab === 'timeline' && <ImportTimelineTab events={events} />}
          </section>
        </div>

        <div className="order-1 xl:order-2">
          <ImportSummaryPanel
            totals={computed.totals}
            currency={header.currency}
            status={header.status}
            lcExpiryDate={header.lc_expiry_date}
            itemCount={items.length}
            alerts={alerts}
            postedAt={IMPORT_LOCKED_STATUSES.includes(header.status) ? postedAt : ''}
            finalLanded={IMPORT_LOCKED_STATUSES.includes(header.status) ? serverLanded : null}
            due={due}
          />
        </div>
      </div>

      {fileId && dialog === 'post' && <ImportPostPreviewModal fileId={fileId} onClose={() => setDialog('')} onPosted={() => afterDialog()} />}
      {fileId && dialog === 'price' && <ImportSalesPriceModal fileId={fileId} items={items} onClose={() => setDialog('')} onDone={() => afterDialog()} />}
      {fileId && dialog === 'late' && (
        <ImportLateCostModal
          fileId={fileId}
          items={items}
          currency={header.currency}
          fileFxRate={header.fx_rate}
          onClose={() => setDialog('')}
          onDone={() => afterDialog(true)}
        />
      )}
      <ConfirmModal
        show={!!ask}
        message={t(ask === 'delete' ? 'importFile.confirmDelete' : ask === 'duty' ? 'importFile.confirmEstimate' : 'importFile.closeConfirm')}
        onCancel={() => setAsk('')}
        className="bg-success hover:opacity-90"
        onConfirm={ask === 'delete' ? remove : ask === 'duty' ? estimateDuty : closeFile}
      />
      {fileId && dialog === 'unpost' && <ImportUnpostModal fileId={fileId} onClose={() => setDialog('')} onDone={() => afterDialog()} />}

      {/* Print: the file line and its summary, black on white. */}
      <div style={{ display: 'none' }}>
        <div ref={printRef} style={{ color: '#000', background: '#fff', padding: 16 }}>
          <h2 style={{ fontWeight: 700, fontSize: 16 }}>
            {title} · {t(`importFile.status.${header.status}`)}
          </h2>
          <p style={{ fontSize: 12, marginBottom: 8 }}>
            {header.supplier_name} {header.country ? `(${header.country})` : ''} · {header.currency} @ {header.fx_rate} · {t('importFile.piNo')} {header.pi_no || '-'} ·{' '}
            {t('importFile.lcNo')} {header.lc_no || '-'}
          </p>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <tbody>
              {[
                [t('importFile.goodsForeign'), `${fmt(computed.totals.total_foreign)} ${header.currency}`],
                [t('importFile.goodsBdt'), fmt(computed.totals.total_bdt)],
                [t('importFile.costEstimate'), fmt(computed.totals.cost_estimate_bdt)],
                [t('importFile.costActual'), fmt(computed.totals.cost_actual_bdt)],
                [t('importFile.costLanded'), fmt(computed.totals.cost_effective_landed_bdt)],
                [t('importFile.costNonLanded'), fmt(computed.totals.cost_non_landed_bdt)],
                [t('importFile.landedTotal'), fmt(computed.totals.landed_bdt)],
              ].map(([label, value]) => (
                <tr key={label}>
                  <td style={{ border: '1px solid #000', padding: '4px 6px' }}>{label}</td>
                  <td style={{ border: '1px solid #000', padding: '4px 6px', textAlign: 'right' }}>{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default withImportGate(ImportFile);
