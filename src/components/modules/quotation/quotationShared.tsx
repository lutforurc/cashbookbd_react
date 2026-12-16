import { useState, type ReactElement } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import dayjs from 'dayjs';
import { FiCheck, FiCopy, FiEdit2, FiEye, FiFileText, FiRefreshCw, FiSend, FiTrash2, FiX } from 'react-icons/fi';
import httpService from '../../services/httpService';
import {
  API_QUOTATION_COPY_URL,
  API_QUOTATION_DELETE_URL,
  API_QUOTATION_REVISE_URL,
  API_QUOTATION_STATUS_URL,
} from '../../services/apiRoutes';
import routes from '../../services/appRoutes';
import { hasPermission } from '../../utils/permissionChecker';
import { Button, IconButton, type IconButtonTone } from '../../../pages/UiElements/CustomButtons';
import ConfirmModal from '../../utils/components/ConfirmModalProps';
import QuotationPrintButton from './QuotationPrintButton';

/** Stored statuses. "Expired" is never stored: the API sends is_expired. */
export const QUOTATION_STATUS: Record<number, string> = {
  1: 'draft',
  2: 'sent',
  3: 'accepted',
  4: 'rejected',
  5: 'converted',
  6: 'superseded',
  7: 'partly',
};

const CHIP: Record<string, string> = {
  draft: 'bg-slate-500/15 text-slate-700 dark:text-slate-200',
  sent: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
  accepted: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  rejected: 'bg-red-500/15 text-red-700 dark:text-red-300',
  converted: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  superseded: 'bg-stone-500/15 text-stone-600 dark:text-stone-300',
  partly: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  expired: 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
};

const chip = 'inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium';

export const QuotationStatusChip = ({ status }: { status: number | string }) => {
  const { t } = useTranslation('common');
  const key = QUOTATION_STATUS[Number(status)] || 'draft';
  return <span className={`${chip} ${CHIP[key]}`}>{t(`quotation.status.${key}`)}</span>;
};

export const ExpiredBadge = () => {
  const { t } = useTranslation('common');
  return <span className={`${chip} ${CHIP.expired}`}>{t('quotation.status.expired')}</span>;
};

/** Contract line math; the server recomputes and is the one that counts. No line discount, like the sales invoice. */
export type QuotationLine = {
  qty: number | string;
  rate: number | string;
};

export const lineTotal = (line: QuotationLine) => (Number(line.qty) || 0) * (Number(line.rate) || 0);

/** VAT and discount are one header amount each, like the sales invoice's TDS / VAT and discount. */
export const quotationTotals = (lines: QuotationLine[], headerDiscount: number | string, headerVat: number | string) => {
  const subtotal = lines.reduce((sum, line) => sum + lineTotal(line), 0);
  const vat = Number(headerVat) || 0;
  const discount = Number(headerDiscount) || 0;
  return { subtotal, vat, discount, total: subtotal + vat - discount };
};

/** A percent of the subtotal, rounded to 2 decimals as the server rounds it. */
export const percentOf = (base: number, percent: number | string) =>
  Math.round(Number((base * (Number(percent) || 0)).toPrecision(12))) / 100;

/** "VAT (5%)" when the quotation's VAT/discount was typed as a percent; the label alone when Fixed. */
export const withPercent = (label: string, percent: any) =>
  percent === null || percent === undefined || percent === '' ? label : `${label} (${Number(percent)}%)`;

export const money = (value: any) =>
  (Number(value) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const day = (value: any) => (value ? dayjs(value).format('DD/MM/YYYY') : '');

/** The payload of a foundData() answer; a refusal riding HTTP 200 is thrown. */
export const unwrap = (response: any) => {
  if (response?.data?.success === false) throw new Error(response.data.message || 'Request refused');
  return response?.data?.data?.data;
};

/** Toast an error unless the HTTP layer already did. */
export const failToast = (error: any, fallback: string) => {
  if (error?.toastReported) return;
  toast.error(error?.response?.data?.message || error?.message || fallback);
};

export const quotationNo = (row: any) =>
  `${row?.quotation_no ?? ''}${Number(row?.revision) > 0 ? ` Rev ${row.revision}` : ''}`;

/** Editable statuses: Draft, Sent, Accepted. */
export const isEditable = (status: any) => [1, 2, 3].includes(Number(status));

/** A small bordered chip around a row's IconButton -- the list's row actions and the form's line buttons. */
export const ROW_ICON_CHIP = 'h-8 w-8 rounded-md border border-[rgb(var(--c-border))] hover:bg-black/5 dark:hover:bg-white/10';

type ConfirmKind = 'revise' | 'reject' | 'expiredInvoice' | 'delete' | null;

/**
 * Every action a quotation row offers, decided by status and permission. The
 * list and the view page both draw this, so the two can never disagree.
 */
export const QuotationActions = ({
  row,
  onChanged,
  showView = true,
  compact = false,
}: {
  row: any;
  onChanged: (next?: any) => void;
  showView?: boolean;
  /** Icons only (names on hover), for the list's one-line rows. */
  compact?: boolean;
}) => {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const permissions = useSelector((s: any) => s.settings?.data?.permissions ?? []);
  const can = (key: string) => hasPermission(permissions, key);
  const [confirm, setConfirm] = useState<ConfirmKind>(null);
  const [busy, setBusy] = useState(false);
  const status = Number(row?.status);
  const id = Number(row?.id);

  const post = async (url: string, body: any, okKey: string) => {
    setBusy(true);
    try {
      const data = unwrap(await httpService.post(url, body));
      toast.success(t(okKey));
      return data;
    } catch (error) {
      failToast(error, t('quotation.actionFailed'));
      return null;
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  const setStatus = async (next: 2 | 3 | 4) => {
    const data = await post(`${API_QUOTATION_STATUS_URL}${id}`, { status: next }, 'quotation.statusSaved');
    if (data !== null) onChanged(data);
  };

  const revise = async () => {
    const data = await post(`${API_QUOTATION_REVISE_URL}${id}`, {}, 'quotation.revised');
    if (data?.id) navigate(routes.quotation_edit.replace(':id', String(data.id)));
    else if (data !== null) onChanged();
  };

  const copy = async () => {
    const data = await post(`${API_QUOTATION_COPY_URL}${id}`, {}, 'quotation.copied');
    if (data?.id) navigate(routes.quotation_edit.replace(':id', String(data.id)));
    else if (data !== null) onChanged();
  };

  const remove = async () => {
    const data = await post(`${API_QUOTATION_DELETE_URL}${id}`, {}, 'quotation.deleted');
    if (data === null) return;
    // The list reloads in place; the View page has nothing left to show.
    if (compact) onChanged();
    else navigate(routes.quotation_list);
  };

  const toInvoice = () => navigate(`${routes.inv_sales}?quotation=${id}`);

  const icon = 'h-4 w-4';
  const btn = 'inline-flex items-center gap-1 px-2 whitespace-nowrap';
  // In the list every action but Create Invoice is a tinted icon with its name
  // on hover, so a row stays one line; the View page keeps the words.
  const chip = ROW_ICON_CHIP;
  const act = (
    show: boolean,
    key: string,
    label: string,
    node: ReactElement,
    onClick: () => void,
    variant?: 'primary' | 'danger' | 'success',
    tone: IconButtonTone = 'default',
  ) => {
    if (!show) return null;
    if (compact && variant !== 'primary') {
      return <IconButton key={key} icon={node} title={label} tone={tone} disabled={busy} onClick={onClick} className={chip} />;
    }
    if (compact) {
      // The main action stays filled blue so it still stands out among the icons.
      return (
        <Button key={key} type="button" variant={variant} disabled={busy} onClick={onClick} title={label} className="inline-flex h-8 w-8 items-center justify-center rounded-md p-0">
          {node}
        </Button>
      );
    }
    return (
      <Button key={key} type="button" variant={variant} disabled={busy} onClick={onClick} className={btn} title={label}>
        {node}
        <span className="text-xs">{label}</span>
      </Button>
    );
  };

  return (
    <div className={`flex items-center gap-1 ${compact ? 'flex-nowrap' : 'flex-wrap'}`} onClick={(e) => e.stopPropagation()}>
      {act(showView && can('quotation.view'), 'view', t('quotation.actions.view'), <FiEye className={icon} />, () =>
        navigate(routes.quotation_view.replace(':id', String(id))), undefined, 'primary',
      )}
      {act(isEditable(status) && can('quotation.edit'), 'edit', t('quotation.actions.edit'), <FiEdit2 className={icon} />, () =>
        navigate(routes.quotation_edit.replace(':id', String(id))), undefined, 'warning',
      )}
      {act([1, 2, 3, 4].includes(status) && can('quotation.edit'), 'revise', t('quotation.actions.revise'), <FiRefreshCw className={icon} />, () =>
        setConfirm('revise'), undefined, 'primary',
      )}
      {act(can('quotation.create'), 'copy', t('quotation.actions.copy'), <FiCopy className={icon} />, copy)}
      {act(status === 1 && can('quotation.edit'), 'sent', t('quotation.actions.markSent'), <FiSend className={icon} />, () => setStatus(2), undefined, 'primary')}
      {act([1, 2, 4].includes(status) && can('quotation.edit'), 'accepted', t('quotation.actions.markAccepted'), <FiCheck className={icon} />, () =>
        setStatus(3), undefined, 'success',
      )}
      {act([1, 2, 3].includes(status) && can('quotation.edit'), 'rejected', t('quotation.actions.markRejected'), <FiX className={icon} />, () =>
        setConfirm('reject'), undefined, 'danger',
      )}
      {can('quotation.view') ? <QuotationPrintButton id={id} className={compact ? chip : undefined} /> : null}
      {act(
        [1, 2, 3, 7].includes(status) && can('quotation.convert'),
        'invoice',
        t('quotation.actions.createInvoice'),
        <FiFileText className={icon} />,
        () => (row?.is_expired ? setConfirm('expiredInvoice') : toInvoice()),
        'primary',
      )}
      {/* Only a rejected or an expired quotation may be removed for good; the
          server refuses anything an invoice already points at. */}
      {act(
        (status === 4 || Boolean(row?.is_expired)) && !row?.converted_sales_id && can('quotation.edit'),
        'delete',
        t('quotation.actions.delete'),
        <FiTrash2 className={icon} />,
        () => setConfirm('delete'),
        'danger',
        'danger',
      )}

      <ConfirmModal
        show={confirm !== null}
        title={t(`quotation.confirm.${confirm ?? 'revise'}Title`)}
        message={t(`quotation.confirm.${confirm ?? 'revise'}`, { no: quotationNo(row), date: day(row?.valid_until) })}
        confirmLabel={t(`quotation.confirm.${confirm ?? 'revise'}Ok`)}
        cancelLabel={t('quotation.cancel')}
        loading={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm === 'revise') void revise();
          else if (confirm === 'reject') void setStatus(4);
          else if (confirm === 'delete') void remove();
          else {
            setConfirm(null);
            toInvoice();
          }
        }}
      />
    </div>
  );
};
