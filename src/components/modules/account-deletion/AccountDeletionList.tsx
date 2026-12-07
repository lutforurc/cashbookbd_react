import { buttonClass, rowActionClass } from '../../../theme/buttonStyles';
import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import httpService from '../../services/httpService';
import { API_ACCOUNT_DELETION_ADMIN_LIST_URL } from '../../services/apiRoutes';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { FIELD_SELECT, fieldClass } from '../../../theme/fieldStyles';

/*
 * The platform-operator review console for account / company deletion requests.
 *
 * ⚠️ The API behind this list is guarded by `platform.admin`; this screen is
 * only the visible half. A tenant administrator who reached the URL would still
 * be refused by the server.
 */

const STATUSES = [
  'submitted',
  'verification_pending',
  'under_review',
  'awaiting_final_confirmation',
  'processing',
  'completed',
  'declined',
  'failed',
];

const statusTone: Record<string, string> = {
  submitted: 'bg-meta-1/15 text-meta-1',
  verification_pending: 'bg-meta-6/15 text-meta-6',
  under_review: 'bg-primary/15 text-primary',
  awaiting_final_confirmation: 'bg-meta-4/20 text-[rgb(var(--c-text))]',
  processing: 'bg-meta-6/15 text-meta-6',
  completed: 'bg-meta-3/15 text-meta-3',
  declined: 'bg-danger/15 text-danger',
  failed: 'bg-danger/15 text-danger',
};

// Status codes stay as sent by the API; only the shown label is translated.
export const STATUS_LABEL_KEY: Record<string, string> = {
  submitted: 'adminUi.accountDeletion.stSubmitted',
  verification_pending: 'adminUi.accountDeletion.stVerificationPending',
  under_review: 'adminUi.accountDeletion.stUnderReview',
  awaiting_final_confirmation: 'adminUi.accountDeletion.stAwaitingFinal',
  processing: 'adminUi.accountDeletion.stProcessing',
  completed: 'adminUi.accountDeletion.stCompleted',
  declined: 'adminUi.accountDeletion.stDeclined',
  failed: 'adminUi.accountDeletion.stFailed',
};

const AccountDeletionList: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await httpService.get(API_ACCOUNT_DELETION_ADMIN_LIST_URL, {
        params: { page, status: status || undefined, type: type || undefined, q: search || undefined },
      });
      const d = res.data?.data?.data;
      setItems(d?.items ?? []);
      setTotal(d?.total ?? 0);
      setLastPage(d?.last_page ?? 1);
    } catch {
      toast.error(t('adminUi.accountDeletion.loadListFailed'));
    } finally {
      setLoading(false);
    }
  }, [page, status, type, search]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <HelmetTitle title={t('adminUi.accountDeletion.listTitle')} />
      <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-6 shadow-default">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <select
          className={`${FIELD_SELECT} px-3 text-sm`}
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
        >
          <option value="">{t('adminUi.accountDeletion.allStatuses')}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(STATUS_LABEL_KEY[s])}
            </option>
          ))}
        </select>
        <select
          className={`${FIELD_SELECT} px-3 text-sm`}
          value={type}
          onChange={(e) => {
            setPage(1);
            setType(e.target.value);
          }}
        >
          <option value="">{t('adminUi.accountDeletion.allTypes')}</option>
          <option value="personal">{t('uiLabel.Personal')}</option>
          <option value="company">{t('uiLabel.Company')}</option>
        </select>
        <input
          className={fieldClass(undefined, 'text-sm')}
          placeholder={t('adminUi.accountDeletion.searchPh')}
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full table-auto text-left text-sm">
          <thead>
            <tr className="border-b border-[rgb(var(--c-border))] text-xs uppercase text-[rgb(var(--c-text-muted))]">
              <th className="px-3 py-2">{t('uiLabel.Reference')}</th>
              <th className="px-3 py-2">{t('uiLabel.Type')}</th>
              <th className="px-3 py-2">{t('uiLabel.Requester')}</th>
              <th className="px-3 py-2">{t('uiLabel.Company')}</th>
              <th className="px-3 py-2">{t('uiLabel.Status')}</th>
              <th className="px-3 py-2">{t('uiLabel.Submitted')}</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((r) => (
              <tr key={r.id} className="border-b border-[rgb(var(--c-border))] text-[rgb(var(--c-text))]">
                <td className="px-3 py-2 font-mono text-xs">{r.reference_no}</td>
                <td className="px-3 py-2 capitalize">{r.request_type === 'company' ? t('uiLabel.Company') : r.request_type === 'personal' ? t('uiLabel.Personal') : r.request_type}</td>
                <td className="px-3 py-2">
                  <div>{r.full_name}</div>
                  <div className="text-xs text-[rgb(var(--c-text-muted))]">{r.email || r.mobile}</div>
                </td>
                <td className="px-3 py-2">{r.company_name || (r.company_id ? `#${r.company_id}` : '—')}</td>
                <td className="px-3 py-2">
                  <span className={`rounded-full px-2 py-1 text-xs font-medium ${statusTone[r.status] ?? ''}`}>
                    {STATUS_LABEL_KEY[r.status] ? t(STATUS_LABEL_KEY[r.status]) : String(r.status).replace(/_/g, ' ')}
                  </span>
                </td>
                <td className="px-3 py-2 text-xs">{r.created_at}</td>
                <td className="px-3 py-2 text-right">
                  <button
                    className={rowActionClass('outline')}
                    onClick={() => navigate(`/admin/account-deletions/${r.id}`)}
                  >
                    {t('uiLabel.Review')}
                  </button>
                </td>
              </tr>
            ))}
            {!loading && items.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">
                  {t('adminUi.accountDeletion.noRequests')}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-[rgb(var(--c-text))]">
        <span>{t('adminUi.accountDeletion.requestCount', { count: total })}</span>
        <div className="flex items-center gap-2">
          <button
            className={buttonClass('outline', 'px-3')}
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            {t('uiLabel.Prev')}
          </button>
          <span>
            {page} / {lastPage}
          </span>
          <button
            className={buttonClass('outline', 'px-3')}
            disabled={page >= lastPage}
            onClick={() => setPage((p) => p + 1)}
          >
            {t('uiLabel.Next')}
          </button>
        </div>
      </div>
    </div>
    </div>
  );
};

export default AccountDeletionList;
