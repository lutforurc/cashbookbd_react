import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FiAlertTriangle, FiAnchor, FiClock, FiDollarSign, FiFileText, FiFolder, FiRefreshCcw, FiTruck } from 'react-icons/fi';
import { toast } from 'react-toastify';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import routes from '../../services/appRoutes';
import { CARD, CARD_HEAD, DASHBOARD_FADE, DASHBOARD_GRID, Tile, count } from '../dashboard/dashboardKit';
import { getImportDashboard } from './importSlice';
import { IMPORT_STATUSES, IMPORT_STATUS_CHIP, fmt, fmtDay, importAlertText } from './importConstants';

// The branch's Decimal Places on every amount (owner rule), not the Trading
// kit's whole-Taka `money`.
const money = (value: number) => fmt(value);
import type { ImportAlert } from './importTypes';
import { withImportGate } from './ImportGate';

interface DashboardData {
  tiles?: Record<string, number | string>;
  pipeline?: { status: string; count: number | string; total_bdt: number | string }[];
  alerts?: ImportAlert[];
}

/**
 * Import Dashboard: what is open, what is on the water, and what needs doing
 * this week. Worked out by the server each time the page opens (there is no
 * scheduler), so a reload is always current.
 */
const ImportDashboard = () => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData>({});
  const [loading, setLoading] = useState(false);

  const run = () => {
    setLoading(true);
    dispatch(getImportDashboard())
      .unwrap()
      .then((res: any) => setData(res && typeof res === 'object' ? res : {}))
      .catch((message: any) => message && toast.error(String(message)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tiles = data.tiles || {};
  const num = (k: string) => Number(tiles[k] ?? 0);
  const pipeline = Array.isArray(data.pipeline) ? data.pipeline : [];
  const alerts = Array.isArray(data.alerts) ? data.alerts : [];
  // Every status gets its bar, in stage order, even one the server left out.
  const stages = IMPORT_STATUSES.map((s) => pipeline.find((p) => p.status === s) || { status: s, count: 0, total_bdt: 0 });
  const maxCount = Math.max(1, ...stages.map((s) => Number(s.count) || 0));
  const openFile = (id: number | string) => navigate(routes.import_file_edit.replace(':id', String(id)));
  const icon = 'text-[11px] text-slate-400';
  const warn = (k: string) => (num(k) > 0 ? 'text-[rgb(var(--c-danger))]' : undefined);

  return (
    <div className={`pb-6 ${DASHBOARD_FADE} ${loading ? 'opacity-60' : ''}`}>
      <HelmetTitle title={t('importFile.dashboardTitle')} />

      <div className="mb-3 flex justify-end">
        <ButtonLoading onClick={run} buttonLoading={loading} label={t('importFile.refresh')} className="whitespace-nowrap text-center mr-0" icon={<FiRefreshCcw className="text-lg" />} />
      </div>

      <div className={`${DASHBOARD_GRID} mb-4 gap-3`}>
        <Tile label={t('importFile.tiles.open_files')} value={count(num('open_files'))} working={t('importFile.tiles.open_files_hint')} icon={<FiFolder className={icon} />} lead tone="text-primary dark:text-secondary" />
        <Tile label={t('importFile.tiles.in_transit_bdt')} value={money(num('in_transit_bdt'))} working={t('importFile.tiles.in_transit_bdt_hint')} icon={<FiAnchor className={icon} />} />
        <Tile label={t('importFile.tiles.arriving_7d')} value={count(num('arriving_7d'))} working={t('importFile.tiles.arriving_7d_hint')} icon={<FiTruck className={icon} />} />
        <Tile label={t('importFile.tiles.lc_expiring_15d')} value={count(num('lc_expiring_15d'))} working={t('importFile.tiles.lc_expiring_15d_hint')} icon={<FiClock className={icon} />} tone={warn('lc_expiring_15d')} />
        <Tile label={t('importFile.tiles.demurrage_risk')} value={count(num('demurrage_risk'))} working={t('importFile.tiles.demurrage_risk_hint')} icon={<FiAlertTriangle className={icon} />} tone={warn('demurrage_risk')} />
        <Tile label={t('importFile.tiles.docs_missing')} value={count(num('docs_missing'))} working={t('importFile.tiles.docs_missing_hint')} icon={<FiFileText className={icon} />} tone={warn('docs_missing')} />
        <Tile label={t('importFile.tiles.foreign_payable_bdt')} value={money(num('foreign_payable_bdt'))} working={t('importFile.tiles.foreign_payable_bdt_hint')} icon={<FiDollarSign className={icon} />} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className={CARD}>
          <div className={CARD_HEAD}>
            <span>{t('importFile.pipeline')}</span>
            <span className="shrink-0 text-[11px] font-normal text-slate-400">{t('importFile.pipelineHint')}</span>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-gray-700">
            {stages.map((s) => (
              <li key={s.status}>
                <button
                  type="button"
                  onClick={() => navigate(`${routes.import_file_list}?status=${s.status}`)}
                  className="grid w-full grid-cols-[6rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-4 py-2 text-left text-[12px] transition hover:bg-[rgb(var(--c-page))] sm:grid-cols-[7rem_minmax(0,1fr)_auto]"
                  title={t('importFile.openList')}
                >
                  <span className={`truncate rounded px-2 py-0.5 text-xs font-medium ${IMPORT_STATUS_CHIP[s.status] || ''}`}>{t(`importFile.status.${s.status}`)}</span>
                  <span className="h-3 overflow-hidden rounded bg-[rgb(var(--c-border))]" aria-hidden>
                    <span className="block h-full rounded bg-primary dark:bg-secondary" style={{ width: `${((Number(s.count) || 0) / maxCount) * 100}%` }} />
                  </span>
                  <span className="col-span-2 whitespace-nowrap text-left tabular-nums sm:col-span-1 sm:text-right">
                    <span className="font-bold">{count(Number(s.count))}</span>
                    <span className="ml-2 text-slate-400">{money(Number(s.total_bdt))}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className={CARD}>
          <div className={CARD_HEAD}>
            <span>{t('importFile.alertsTitle')}</span>
            <span className="shrink-0 text-[11px] font-normal text-slate-400">{count(alerts.length)}</span>
          </div>
          {alerts.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-400">{loading ? t('importFile.loading') : t('importFile.noAlerts')}</p>
          ) : (
            <ul className="max-h-[28rem] divide-y divide-slate-100 overflow-y-auto dark:divide-gray-700">
              {alerts.map((a, index) => {
                const overdue = Number(a.days_left) < 0;
                return (
                  <li key={`${a.file_id}-${a.type}-${index}`}>
                    <button
                      type="button"
                      onClick={() => openFile(a.file_id)}
                      className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2 text-left text-[12px] transition hover:bg-[rgb(var(--c-page))]"
                    >
                      <FiAlertTriangle className={overdue ? 'text-[rgb(var(--c-danger))]' : 'text-[rgb(var(--c-warning))]'} />
                      <span className="min-w-0">
                        <span className="font-semibold">{a.file_no || `#${a.file_id}`}</span>
                        <span className={`ml-2 ${overdue ? 'text-[rgb(var(--c-danger))]' : ''}`}>{importAlertText(t, a)}</span>
                      </span>
                      <span className="whitespace-nowrap text-slate-400">{fmtDay(a.date)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};

export default withImportGate(ImportDashboard);
