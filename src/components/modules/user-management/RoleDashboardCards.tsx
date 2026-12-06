import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiArrowLeft, FiCheckSquare, FiSave, FiSquare } from 'react-icons/fi';
import HelmetTitle from '../../utils/others/HelmetTitle';
import ToggleSwitch from '../../utils/utils-functions/ToggleSwitch';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { CARD } from '../../../theme/surfaceStyles';
import httpService from '../../services/httpService';
import { API_BASE_URL } from '../../services/apiRoutes';
import routes from '../../services/appRoutes';

type Dashboard = {
  key: string;
  title: string;
  cards: { id: string; title: string }[];
  chosen: string[] | null;
};

/**
 * Which dashboard cards one role sees. Saved per company, so it is the same on
 * every branch. A dashboard never saved (chosen null) shows every card.
 */
const RoleDashboardCards = () => {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const { id } = useParams();
  const canManage = useSelector((state: any) => state.settings?.data?.can_manage_dashboard_cards);
  const url = `${API_BASE_URL}/roles/${id}/dashboard-cards`;

  const [roleName, setRoleName] = useState('');
  const [dashboards, setDashboards] = useState<Dashboard[]>([]);
  // What is ticked now, per dashboard key. Every card for a dashboard not set yet.
  const [chosen, setChosen] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await httpService.get(url);
      const body = res?.data;
      if (body?.success === false) throw { message: body?.message };
      // foundData() wraps the payload once more: body.data.data.
      const data = body?.data?.data ?? body?.data ?? {};
      const list: Dashboard[] = Array.isArray(data.dashboards) ? data.dashboards : [];
      setRoleName(data.role_name || '');
      setDashboards(list);
      setChosen(
        Object.fromEntries(
          list.map((d) => [d.key, Array.isArray(d.chosen) ? d.chosen : d.cards.map((c) => c.id)]),
        ),
      );
    } catch (error: any) {
      if (!error?.toastReported) toast.error(error?.response?.data?.message || error?.message || t('roleDashboardCards.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (canManage) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, canManage]);

  const toggle = (key: string, cardId: string, on: boolean) =>
    setChosen((current) => {
      const ids = current[key] || [];
      return { ...current, [key]: on ? [...ids.filter((x) => x !== cardId), cardId] : ids.filter((x) => x !== cardId) };
    });

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await httpService.post(url, { cards: chosen });
      if (res?.data?.success === false) throw { message: res.data.message };
      toast.success(res?.data?.message || t('roleDashboardCards.saved'));
      await load();
    } catch (error: any) {
      if (!error?.toastReported) toast.error(error?.response?.data?.message || error?.message || t('roleDashboardCards.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const backButton = (
    <ButtonLoading
      className="p-2"
      icon={<FiArrowLeft />}
      label={t('roleDashboardCards.back')}
      onClick={() => navigate(routes.roles)}
    />
  );

  if (!canManage) {
    return (
      <div>
        <HelmetTitle title={t('roleDashboardCards.title')} />
        <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">{t('roleDashboardCards.notAllowed')}</p>
        {backButton}
      </div>
    );
  }

  return (
    <div>
      <HelmetTitle title={t('roleDashboardCards.title')} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">
            {roleName ? t('roleDashboardCards.forRole', { role: roleName }) : t('roleDashboardCards.title')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t('roleDashboardCards.hint')}</p>
        </div>
        <div className="flex gap-2">
          {backButton}
          <ButtonLoading
            className="p-2"
            icon={<FiSave />}
            label={t('roleDashboardCards.save')}
            onClick={save}
            buttonLoading={saving}
            disabled={loading || dashboards.length === 0}
            variant="primary"
          />
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">{t('roleDashboardCards.loading')}</p>
      ) : dashboards.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">{t('roleDashboardCards.none')}</p>
      ) : (
        dashboards.map((dashboard) => {
          const ids = chosen[dashboard.key] || [];
          return (
            <div key={dashboard.key} className={`mb-5 rounded-xl p-4 shadow-sm ${CARD}`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] pb-2">
                <h3 className="text-base font-semibold text-gray-800 dark:text-gray-100">{dashboard.title}</h3>
                <div className="flex gap-2">
                  <ButtonLoading
                    size="sm"
                    icon={<FiCheckSquare />}
                    label={t('roleDashboardCards.selectAll')}
                    onClick={() => setChosen((c) => ({ ...c, [dashboard.key]: dashboard.cards.map((card) => card.id) }))}
                  />
                  <ButtonLoading
                    size="sm"
                    icon={<FiSquare />}
                    label={t('roleDashboardCards.clearAll')}
                    onClick={() => setChosen((c) => ({ ...c, [dashboard.key]: [] }))}
                  />
                </div>
              </div>

              {dashboard.chosen === null ? (
                <p className="mb-3 text-xs text-amber-700 dark:text-amber-300">{t('roleDashboardCards.notSet')}</p>
              ) : null}

              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {dashboard.cards.map((card) => (
                  <li key={card.id}>
                    <ToggleSwitch
                      label={card.title}
                      checked={ids.includes(card.id)}
                      onChange={(on) => toggle(dashboard.key, card.id, on)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          );
        })
      )}
    </div>
  );
};

export default RoleDashboardCards;
