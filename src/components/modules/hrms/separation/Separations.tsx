import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiEdit2, FiPlus, FiTrash2 } from 'react-icons/fi';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import { RowActions, RowMenuItem } from '../../../utils/fields/RowActions';
import { buttonClass } from '../../../../theme/buttonStyles';
import { CARD } from '../../../../theme/surfaceStyles';
import httpService from '../../../services/httpService';
import { API_HRMS_SEPARATIONS_URL } from '../../../services/apiRoutes';
import routes from '../../../services/appRoutes';
import { toLocalDigits } from '../../../../i18n/mapper';

/** HRM -> Separation: this branch's employees who left, and where each settlement stands. */
const Separations = ({ user }: any) => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const local = i18n.language !== 'en';
  const n = (v: any) => toLocalDigits(String(v ?? ''), i18n.language);
  const money = (v: number) => n(Math.round(Number(v || 0)).toLocaleString('en-IN'));
  const dmy = (ymd?: string | null) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd || ''));
    return m ? n(`${m[3]}/${m[2]}/${m[1]}`) : '—';
  };

  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [deleting, setDeleting] = useState<any>(null);

  const load = () => {
    setLoading(true);
    httpService
      .get(API_HRMS_SEPARATIONS_URL, { params: { branch_id: user?.branch_id } })
      .then((res) => {
        setRows(res?.data?.data?.data ?? res?.data?.data ?? []);
        setMessage('');
      })
      .catch((e) => setMessage(e?.response?.data?.message || t('hrmSeparation.loadFailed')))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (user?.branch_id) load();
  }, [user?.branch_id]);

  const remove = async () => {
    try {
      const res = await httpService.post(`${API_HRMS_SEPARATIONS_URL}/delete/${deleting.id}`);
      toast.success(res?.data?.message || t('hrmSeparation.deleted'));
      setDeleting(null);
      load();
    } catch (e: any) {
      if (!e?.toastReported) toast.error(e?.response?.data?.message || t('hrmSeparation.saveFailed'));
    }
  };

  return (
    <>
      <HelmetTitle title={t('hrmSeparation.listTitle')} />

      <div className="mb-3 flex justify-end">
        <Link to={routes.hrms_separation_new} className={`${buttonClass('primary', 'h-9 px-4 text-sm')} inline-flex items-center gap-2`}>
          <FiPlus /> {t('hrmSeparation.new')}
        </Link>
      </div>

      {loading ? <Loader /> : null}
      {message && <div className={`${CARD} mb-3 p-4 text-sm text-danger`}>{message}</div>}

      {!loading && !message && (
        <section className={CARD}>
          {rows.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              <p className="mb-1 font-medium">{t('hrmSeparation.emptyTitle')}</p>
              <p>{t('hrmSeparation.emptyHint')}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-700/40 dark:text-slate-300">
                  <tr>
                    <th className="px-3 py-2 text-left">{t('hrmSeparation.employee')}</th>
                    <th className="px-3 py-2 text-left">{t('hrmSeparation.type')}</th>
                    <th className="px-3 py-2 text-left">{t('hrmSeparation.lastWorkingDate')}</th>
                    <th className="px-3 py-2 text-right">{t('hrmSeparation.netPayable')}</th>
                    <th className="px-3 py-2 text-left">{t('hrmSeparation.status')}</th>
                    <th className="w-16 px-3 py-2 text-center">{t('hrmDevices.action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgb(var(--c-border))]">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                      <td className="px-3 py-2">
                        <Link to={routes.hrms_separation_edit.replace(':id', String(r.id))} className="font-medium hover:text-primary hover:underline">
                          {(local && r.name_local) || r.name}
                        </Link>
                        <div className="text-xs text-slate-500">{t('hrmSeparation.cardNo')}: {n(r.card_no) || '—'}</div>
                      </td>
                      <td className="px-3 py-2">{t(`hrmSeparation.type_${r.type}`)}</td>
                      <td className="px-3 py-2">{dmy(r.last_working_date)}</td>
                      <td className="px-3 py-2 text-right font-semibold">{money(r.net_payable)}</td>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                            r.status === 'final'
                              ? 'bg-slate-100 text-slate-700 ring-slate-400/40 dark:bg-slate-500/20 dark:text-slate-200'
                              : 'bg-amber-50 text-amber-800 ring-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${r.status === 'final' ? 'bg-slate-500' : 'bg-amber-500'}`} />
                          {r.status === 'final' ? t('hrmSeparation.status_final') : t('hrmSeparation.status_draft')}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <RowActions>
                          <RowMenuItem icon={FiEdit2} tone="primary" label={t('hrmSeparation.open')} onClick={() => navigate(routes.hrms_separation_edit.replace(':id', String(r.id)))} />
                          {r.status !== 'final' && <RowMenuItem icon={FiTrash2} tone="danger" label={t('hrmSeparation.deleteDraft')} onClick={() => setDeleting(r)} />}
                        </RowActions>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <ConfirmModal
        show={!!deleting}
        title={t('hrmSeparation.deleteDraft')}
        message={t('hrmSeparation.deleteMessage', { name: (deleting && ((local && deleting.name_local) || deleting.name)) || '' })}
        confirmLabel={t('hrmSeparation.deleteDraft')}
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
      />
    </>
  );
};

export default Separations;
