import { TABLE_FOOT, TABLE_HEAD } from '../../../theme/surfaceStyles';
import React from 'react';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { useSelector } from 'react-redux';
import { hasPermission } from '../../utils/permissionChecker';
import InputElement from '../../utils/fields/InputElement';
import { confirmDialog } from '../../utils/components/confirmDialog';
import { Button } from '../../../pages/UiElements/CustomButtons';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import httpService from '../../services/httpService';
import { API_BRANCH_TRANSFER_UPDATE_WITH_RECEIVE_URL } from '../../services/apiRoutes';

/**
 * What was sent against what arrived, for one challan.
 *
 * Shared by the Transfer List and the Receive List: the question is the same
 * from either end -- "against what was sent" -- and the endpoint answers about
 * the issue whichever of the two you hand it.
 *
 * The difference is the column worth reading, so it is the one that carries
 * colour: red where less landed than left, amber where more did, and plain ink
 * where the two agree -- which is every line nobody needs to look into.
 *
 * A consignment is rarely one price. Nine freezers can be three bought at
 * 3,500, three at 4,000 and three at 4,500, and the branch receiving them has
 * to know which: that is what its stock is now worth, and what a later sale is
 * measured against. So each line carries its cost and opens to show the layers
 * behind it.
 *
 * Where there is more than one price the Rate cell is left empty rather than
 * averaged. The total is real money and stays; an average rate is not a price
 * anything was bought at, and printing one invites it to be read as if it were.
 */
const ComparisonPanel = ({
  comparison,
  onClose,
  onSaved,
}: {
  comparison: any;
  onClose: () => void;
  onSaved?: () => void;
}) => {
  const { t } = useTranslation();
  const rows: any[] = Array.isArray(comparison?.rows) ? comparison.rows : [];
  const totals = comparison?.totals ?? {};

  // Transfers posted before they carried their cost have nothing to show, and
  // a column of dashes is worse than no column.
  const hasCost = rows.some((row) => Number(row?.amount || 0) > 0);

  // Edit both ends of a received challan at once: the issue's quantity and the
  // receive's received/damaged/short, saved in one go by the server.
  const [edits, setEdits] = React.useState<Record<number, any> | null>(null);
  const [saving, setSaving] = React.useState(false);
  // The reason is typed in the panel itself, not in a browser prompt.
  const [asking, setAsking] = React.useState(false);
  const [reasonText, setReasonText] = React.useState('');
  const permissions = useSelector((state: any) => state.settings?.data?.permissions ?? []);
  const canEdit =
    Boolean(comparison?.is_received) &&
    rows.length > 0 &&
    Boolean(comparison?.my_side) &&
    hasPermission(permissions, 'branch.transfer.edit_received');
  const side: string | null = comparison?.my_side ?? null;

  const startEdit = () =>
    setEdits(
      Object.fromEntries(
        rows.map((r) => [
          r.product_id,
          { issued: r.issued_qty, received: r.received_qty, damaged: r.damaged_qty, short: r.short_qty },
        ]),
      ),
    );

  const setField = (pid: number, key: string, value: string) =>
    setEdits((prev) => ({ ...(prev as any), [pid]: { ...(prev as any)[pid], [key]: value } }));

  const save = async (allowNegative = false, prevReason?: string) => {
    if (!edits) return;
    const reason = (prevReason ?? reasonText).trim();
    if (reason.length < 5) {
      toast.error('A reason of at least 5 characters is required.');
      return;
    }
    const ids = Object.keys(edits);
    const body = {
      allow_negative: allowNegative,
      reason,
      ...(side === 'issue'
        ? {
            table_data: ids
              .filter((pid) => Number(edits[+pid].issued) > 0)
              .map((pid) => ({ code: +pid, qty: Number(edits[+pid].issued) })),
          }
        : {
            receive_table_data: ids
              .filter((pid) => Number(edits[+pid].received) > 0)
              .map((pid) => ({
                code: +pid,
                qty: Number(edits[+pid].received),
                damaged_qty: Number(edits[+pid].damaged || 0),
                short_qty: Number(edits[+pid].short || 0),
              })),
          }),
    };
    setSaving(true);
    try {
      const res = await httpService.post(
        `${API_BRANCH_TRANSFER_UPDATE_WITH_RECEIVE_URL}${comparison.issue_transfer_id}`,
        body,
      );
      const d = res.data;
      if (d?.stock_shortage) {
        if (await confirmDialog(`${d.message}`, { confirmLabel: 'Transfer anyway' })) await save(true, reason);
        return;
      }
      if (d?.success) {
        toast.success(d?.message || 'Updated');
        setEdits(null);
        setAsking(false);
        setReasonText('');
        onSaved?.();
      } else {
        toast.error(d?.error?.message || d?.message || 'Update failed');
      }
    } catch (e: any) {
      toast.error(e?.response?.data?.message || e?.message || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  const num = (pid: number, key: string) => (
    <input
      type="number"
      step="any"
      min={0}
      value={edits?.[pid]?.[key] ?? ''}
      onChange={(e) => setField(pid, key, e.target.value)}
      className="w-full rounded border border-[rgb(var(--c-border))] bg-transparent px-1 py-0.5 text-right"
    />
  );

  const [openRows, setOpenRows] = React.useState<Record<number, boolean>>({});

  const toggle = (productId: number) =>
    setOpenRows((prev) => ({ ...prev, [productId]: !prev[productId] }));

  const difference = (value: number) => {
    const n = Number(value || 0);
    if (n === 0) return <span className="text-[rgb(var(--c-text-muted))] dark:text-[rgb(var(--c-text-muted))]">0</span>;
    return (
      <span className={n < 0 ? 'font-semibold text-danger' : 'font-semibold text-meta-6'}>
        {n > 0 ? `+${thousandSeparator(n)}` : thousandSeparator(n)}
      </span>
    );
  };

  const cell = 'border border-[rgb(var(--c-border))] px-2 py-1.5';
  const columnCount = hasCost ? 8 : 6;

  return (
    <div className="border-y border-blue-500/30 bg-[rgb(var(--c-table-body))] px-3 py-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[rgb(var(--c-text))] dark:text-[rgb(var(--c-text))]">
          {t('stockUi.transferList.issuedVsReceived')}
          <span className="ml-3 text-xs font-normal">
            Issue: <b>{comparison?.issue_voucher?.vr_no ?? '-'}</b>
            {' → '}Receive:{' '}
            <b>
              {Array.isArray(comparison?.receive_vouchers) && comparison.receive_vouchers.length
                ? comparison.receive_vouchers.map((v: any) => v.vr_no).join(', ')
                : '-'}
            </b>
          </span>
          {!comparison?.is_received && (
            <span className="ml-2 text-xs font-normal text-danger">
              {t('stockUi.transferList.nothingReceivedYet')}
            </span>
          )}
        </h3>
        {canEdit && (
          <span className="ml-auto mr-3 flex gap-3 text-xs">
            {edits ? (
              <>
                <Button type="button" onClick={() => setAsking(true)} className="text-blue-500 underline-offset-2 hover:underline">
                  {t('uiLabel.Save')}
                </Button>
                <Button type="button" onClick={() => { setEdits(null); setAsking(false); }} className="underline-offset-2 hover:underline">
                  {t('uiLabel.Cancel')}
                </Button>
              </>
            ) : (
              <Button type="button" onClick={startEdit} className="text-blue-500 underline-offset-2 hover:underline">
                {t('uiLabel.Edit')}
              </Button>
            )}
          </span>
        )}
        <Button
          type="button"
          onClick={onClose}
          className="text-xs text-blue-500 underline-offset-2 hover:underline"
        >
          {t('uiLabel.Close')}
        </Button>
      </div>

      {edits && asking && (
        <div className="mb-2 flex flex-wrap items-end gap-2 rounded border border-blue-400 bg-blue-50 px-3 py-2 text-sm dark:bg-blue-900/20">
          <InputElement
            id="correction_reason"
            name="correction_reason"
            label="Reason for this correction (required)"
            placeholder="Why is this being corrected?"
            value={reasonText}
            onChange={(e) => setReasonText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !saving && save()}
            wrapperClassName="min-w-[260px] flex-1"
          />
          <Button type="button" onClick={() => save()} className="font-semibold text-blue-600 underline-offset-2 hover:underline">
            {saving ? '...' : 'Confirm & Save'}
          </Button>
          <Button type="button" onClick={() => setAsking(false)} className="underline-offset-2 hover:underline">
            {t('uiLabel.Cancel')}
          </Button>
        </div>
      )}

      {comparison?.is_received && Number(totals.difference || 0) !== 0 && (
        <div className="mb-2 rounded border border-red-400 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 dark:bg-red-900/30 dark:text-red-300">
          ⚠ Mismatch: issued {thousandSeparator(totals.issued_qty)}, received {thousandSeparator(totals.received_qty)}
          {' '}(difference {Number(totals.difference) > 0 ? '+' : ''}{thousandSeparator(totals.difference)})
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className={`${TABLE_HEAD} text-left`}>
              <th className={cell}>{t('uiLabel.Product')}</th>
              <th className={`${cell} w-28 text-right`}>{t('uiLabel.Issued')}</th>
              <th className={`${cell} w-28 text-right`}>{t('uiLabel.Received')}</th>
              <th className={`${cell} w-24 text-right`}>{t('uiLabel.Damaged')}</th>
              <th className={`${cell} w-24 text-right`}>{t('uiLabel.Short')}</th>
              <th className={`${cell} w-28 text-right`}>{t('uiLabel.Difference')}</th>
              {hasCost && <th className={`${cell} w-28 text-right`}>{t('uiLabel.Rate')}</th>}
              {hasCost && <th className={`${cell} w-32 text-right`}>{t('uiLabel.Amount')}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columnCount}
                  className={`${cell} py-4 text-center text-[rgb(var(--c-text-muted))] dark:text-[rgb(var(--c-text-muted))]`}
                >
                  {t('stockUi.transferList.noProductOnChallan')}
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const layers: any[] = Array.isArray(row?.cost_layers) ? row.cost_layers : [];
                // One price needs no breakdown; the average is that price.
                const canOpen = layers.length > 1;
                const isOpen = Boolean(openRows[row.product_id]);

                return (
                  <React.Fragment key={row.product_id}>
                    <tr className={Number(row.difference || 0) !== 0 ? 'bg-red-50 dark:bg-red-900/20' : ''}>
                      <td className={cell}>
                        {canOpen ? (
                          <Button
                            type="button"
                            onClick={() => toggle(row.product_id)}
                            className="text-left text-blue-500 underline-offset-2 hover:underline"
                            title={t('stockUi.transferList.showPricesTip')}
                          >
                            {row.product_name}
                            <span className="ml-1 text-xs">
                              ({t('stockUi.transferList.ratesCount', { n: layers.length })} {isOpen ? '▴' : '▾'})
                            </span>
                          </Button>
                        ) : (
                          row.product_name
                        )}
                      </td>
                      <td className={`${cell} text-right`}>{edits && side === 'issue' ? num(row.product_id, 'issued') : thousandSeparator(row.issued_qty)}</td>
                      <td className={`${cell} text-right`}>{edits && side === 'receive' ? num(row.product_id, 'received') : thousandSeparator(row.received_qty)}</td>
                      <td className={`${cell} text-right`}>{edits && side === 'receive' ? num(row.product_id, 'damaged') : thousandSeparator(row.damaged_qty)}</td>
                      <td className={`${cell} text-right`}>{edits && side === 'receive' ? num(row.product_id, 'short') : thousandSeparator(row.short_qty)}</td>
                      <td className={`${cell} text-right`}>{difference(row.difference)}</td>
                      {hasCost && (
                        <td className={`${cell} text-right`}>
                          {/* Blank when the goods came in at more than one
                              price: the API sends no rate, because an average
                              of them is a figure nothing was bought at. The
                              layers below carry the real ones. */}
                          {row.rate === null || row.rate === undefined
                            ? ''
                            : thousandSeparator(row.rate)}
                        </td>
                      )}
                      {hasCost && (
                        <td className={`${cell} text-right`}>{thousandSeparator(row.amount)}</td>
                      )}
                    </tr>

                    {hasCost &&
                      isOpen &&
                      layers.map((layer, index) => (
                        <tr key={`${row.product_id}-${index}`} className="bg-[rgb(var(--c-table-body))]">
                          <td className={`${cell} pl-8 text-xs text-[rgb(var(--c-text-muted))] dark:text-[rgb(var(--c-text-muted))]`}>
                            {t('stockUi.challan.atRate', { rate: thousandSeparator(layer.rate) })}
                          </td>
                          <td className={`${cell} text-right text-xs`}>
                            {thousandSeparator(layer.qty)}
                          </td>
                          <td className={cell} colSpan={3}></td>
                          <td className={cell}></td>
                          <td className={`${cell} text-right text-xs`}>
                            {thousandSeparator(layer.rate)}
                          </td>
                          <td className={`${cell} text-right text-xs`}>
                            {thousandSeparator(layer.amount)}
                          </td>
                        </tr>
                      ))}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className={TABLE_FOOT}>
                <td className={`${cell} text-right`}>{t('uiLabel.Total')}</td>
                <td className={`${cell} text-right`}>{thousandSeparator(totals.issued_qty)}</td>
                <td className={`${cell} text-right`}>{thousandSeparator(totals.received_qty)}</td>
                <td className={`${cell} text-right`}>{thousandSeparator(totals.damaged_qty)}</td>
                <td className={`${cell} text-right`}>{thousandSeparator(totals.short_qty)}</td>
                <td className={`${cell} text-right`}>{difference(totals.difference)}</td>
                {hasCost && <td className={cell}></td>}
                {hasCost && (
                  <td className={`${cell} text-right`}>{thousandSeparator(totals.amount)}</td>
                )}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
};

export default ComparisonPanel;
