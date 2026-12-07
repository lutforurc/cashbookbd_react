import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Trans, useTranslation } from 'react-i18next';
import { STATUS_LABEL_KEY } from './AccountDeletionList';
import httpService from '../../services/httpService';
import { API_ACCOUNT_DELETION_ADMIN_LIST_URL } from '../../services/apiRoutes';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { fieldClass } from '../../../theme/fieldStyles';
import { buttonClass } from '../../../theme/buttonStyles';

/*
 * One deletion request: verify, review, confirm, process.
 *
 * ⚠️ The two things this screen refuses to do casually:
 *   - it shows the COMPANY and its scope before the final confirmation, and
 *     the reviewer echoes the company id, so "delete this company" is a
 *     decision about a named company, not a button pressed blind;
 *   - nothing here marks a request `completed` -- only the API does, and only
 *     once the deletion has actually finished.
 */

const AccountDeletionDetail: React.FC = () => {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState('document_check');
  const [declineReason, setDeclineReason] = useState('');
  const [confirmCompany, setConfirmCompany] = useState(false);

  const base = `${API_ACCOUNT_DELETION_ADMIN_LIST_URL}/${id}`;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await httpService.get(base);
      setState(res.data?.data?.data);
    } catch {
      toast.error(t('adminUi.accountDeletion.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [base]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (path: string, body: any, okMessage: string) => {
    setBusy(true);
    try {
      const res = await httpService.post(`${base}/${path}`, body);
      if (res.data?.success === false) {
        toast.error(res.data?.error?.message || res.data?.message || t('adminUi.accountDeletion.actionRefused'));
        return;
      }
      toast.success(okMessage);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.response?.data?.message || t('adminUi.accountDeletion.actionFailed'));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="p-6 text-sm text-[rgb(var(--c-text))]">{t('uiLabel.Loading…')}</div>;
  if (!state?.request) return <div className="p-6 text-sm text-[rgb(var(--c-text))]">{t('adminUi.accountDeletion.notFound')}</div>;

  const r = state.request;
  const company = state.company;
  const isCompany = r.request_type === 'company';
  const canProcess = isCompany
    ? r.status === 'awaiting_final_confirmation'
    : ['under_review', 'awaiting_final_confirmation'].includes(r.status);

  const box = 'rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-5 shadow-default';
  const field = fieldClass(undefined, 'w-full text-sm');

  return (
    <div className="space-y-5">
      <HelmetTitle title={t('adminUi.accountDeletion.detailTitle')} />
      <button onClick={() => navigate('/admin/account-deletions')} className="text-sm text-primary">
        {t('adminUi.accountDeletion.back')}
      </button>

      <div className={box}>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h2 className="mr-auto text-lg font-semibold text-[rgb(var(--c-text))]">{r.reference_no}</h2>
          <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-medium capitalize text-primary">
            {r.request_type === 'company' ? t('uiLabel.Company') : r.request_type === 'personal' ? t('uiLabel.Personal') : r.request_type}
          </span>
          <span className="rounded-full bg-meta-4/20 px-3 py-1 text-xs font-medium text-[rgb(var(--c-text))]">
            {STATUS_LABEL_KEY[r.status] ? t(STATUS_LABEL_KEY[r.status]) : String(r.status).replace(/_/g, ' ')}
          </span>
        </div>

        <dl className="grid gap-x-6 gap-y-2 text-sm text-[rgb(var(--c-text))] sm:grid-cols-2">
          <div><dt className="text-xs text-[rgb(var(--c-text-muted))]">{t('uiLabel.Requester')}</dt><dd>{r.full_name}</dd></div>
          <div><dt className="text-xs text-[rgb(var(--c-text-muted))]">{t('uiLabel.Email')}</dt><dd>{r.email || '—'}</dd></div>
          <div><dt className="text-xs text-[rgb(var(--c-text-muted))]">{t('uiLabel.Mobile')}</dt><dd>{r.mobile || '—'}</dd></div>
          <div><dt className="text-xs text-[rgb(var(--c-text-muted))]">{t('adminUi.accountDeletion.submittedCompanyName')}</dt><dd>{r.company_name || '—'}</dd></div>
          <div><dt className="text-xs text-[rgb(var(--c-text-muted))]">{t('adminUi.accountDeletion.verified')}</dt><dd>{r.verified_at ? `${r.verified_at} (${r.verification_method})` : t('uiLabel.Not yet')}</dd></div>
          <div><dt className="text-xs text-[rgb(var(--c-text-muted))]">{t('adminUi.accountDeletion.finalConfirmed')}</dt><dd>{r.final_confirmed_at || t('uiLabel.Not yet')}</dd></div>
          {r.reason ? <div className="sm:col-span-2"><dt className="text-xs text-[rgb(var(--c-text-muted))]">{t('uiLabel.Reason')}</dt><dd>{r.reason}</dd></div> : null}
          {r.decline_reason ? <div className="sm:col-span-2"><dt className="text-xs text-[rgb(var(--c-text-muted))]">{t('adminUi.accountDeletion.declineReason')}</dt><dd>{r.decline_reason}</dd></div> : null}
          {r.failure_message ? <div className="sm:col-span-2"><dt className="text-xs text-[rgb(var(--c-text-muted))]">{t('adminUi.accountDeletion.failure')}</dt><dd className="text-danger">{r.failure_message}</dd></div> : null}
        </dl>
      </div>

      {isCompany && (
        <div className={`${box} border-meta-1`}>
          <h3 className="mb-2 text-base font-semibold text-[rgb(var(--c-text))]">{t('adminUi.accountDeletion.scopeHeading')}</h3>
          {company ? (
            <p className="text-sm text-[rgb(var(--c-text))]">
              <Trans
                i18nKey="adminUi.accountDeletion.scopeText"
                values={{ name: company.name, id: company.id, branches: company.branches, users: company.users }}
                components={{ 1: <strong /> }}
              />
            </p>
          ) : (
            <p className="text-sm text-danger">
              {t('adminUi.accountDeletion.noCompany')}
            </p>
          )}
          {r.confirmed_company_id ? (
            <p className="mt-2 text-xs text-[rgb(var(--c-text-muted))]">
              {t('adminUi.accountDeletion.companyConfirmedAt', { id: r.confirmed_company_id })}
            </p>
          ) : null}
        </div>
      )}

      {/* Verify */}
      <div className={box}>
        <h3 className="mb-3 text-base font-semibold text-[rgb(var(--c-text))]">{t('adminUi.accountDeletion.verifyHeading')}</h3>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            <span className="mb-1 block text-xs text-[rgb(var(--c-text-muted))]">{t('uiLabel.Method')}</span>
            <select className={field} value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="document_check">{t('adminUi.accountDeletion.documentCheck')}</option>
              <option value="phone_callback">{t('adminUi.accountDeletion.phoneCallback')}</option>
              <option value="email_reply">{t('adminUi.accountDeletion.emailReply')}</option>
              <option value="in_person">{t('adminUi.accountDeletion.inPerson')}</option>
            </select>
          </label>
          {isCompany && (
            <label className="text-sm">
              <span className="mb-1 block text-xs text-[rgb(var(--c-text-muted))]">{t('adminUi.accountDeletion.verifiedCompanyId')}</span>
              <input
                className={field}
                placeholder={t('adminUi.accountDeletion.companyIdPh')}
                defaultValue={company?.id ?? r.company_id ?? ''}
                onChange={(e) => (r._companyId = e.target.value)}
              />
            </label>
          )}
          <button
            disabled={busy}
            className={buttonClass('default', 'px-4 text-sm')}
            onClick={() => act('verify', { verification_method: method, company_id: r._companyId ? Number(r._companyId) : company?.id }, t('adminUi.accountDeletion.verifiedToast'))}
          >
            {t('adminUi.accountDeletion.markVerified')}
          </button>
        </div>
        <p className="mt-2 text-xs text-[rgb(var(--c-text-muted))]">
          {t('adminUi.accountDeletion.verifyNote')}
        </p>
      </div>

      {/* Review / decline */}
      <div className={box}>
        <h3 className="mb-3 text-base font-semibold text-[rgb(var(--c-text))]">{t('uiLabel.Review')}</h3>
        <div className="mb-3 flex flex-wrap gap-2">
          <button disabled={busy} className={buttonClass('outline', 'px-3 text-sm')} onClick={() => act('status', { status: 'verification_pending' }, t('adminUi.accountDeletion.statusUpdated'))}>{t('adminUi.accountDeletion.stVerificationPending')}</button>
          <button disabled={busy} className={buttonClass('outline', 'px-3 text-sm')} onClick={() => act('status', { status: 'under_review' }, t('adminUi.accountDeletion.statusUpdated'))}>{t('adminUi.accountDeletion.stUnderReview')}</button>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="grow text-sm">
            <span className="mb-1 block text-xs text-[rgb(var(--c-text-muted))]">{t('adminUi.accountDeletion.declineReason')}</span>
            <input className={field} value={declineReason} onChange={(e) => setDeclineReason(e.target.value)} />
          </label>
          <button
            disabled={busy || !declineReason.trim()}
            className={buttonClass('outline', 'px-4 text-sm text-danger! border-danger!')}
            onClick={() => act('decline', { reason: declineReason }, t('adminUi.accountDeletion.declinedToast'))}
          >
            {t('uiLabel.Decline')}
          </button>
        </div>
      </div>

      {/* Final confirmation */}
      <div className={box}>
        <h3 className="mb-3 text-base font-semibold text-[rgb(var(--c-text))]">{t('adminUi.accountDeletion.finalHeading')}</h3>
        <label className="flex items-start gap-2.5 text-sm text-[rgb(var(--c-text))]">
          <input type="checkbox" className="mt-0.5" checked={confirmCompany} onChange={(e) => setConfirmCompany(e.target.checked)} />
          <span>
            {isCompany
              ? t('adminUi.accountDeletion.confirmCompany', { id: company?.id ?? r.company_id })
              : t('adminUi.accountDeletion.confirmPersonal')}
          </span>
        </label>
        <button
          disabled={busy || !confirmCompany}
          className={buttonClass('default', 'mt-3 px-4 text-sm')}
          onClick={() => act('final-confirm', { confirm: true, company_id: company?.id ?? r.company_id }, t('adminUi.accountDeletion.finalRecorded'))}
        >
          {t('adminUi.accountDeletion.recordFinal')}
        </button>
      </div>

      {/* Process */}
      <div className={`${box} border-danger`}>
        <h3 className="mb-2 text-base font-semibold text-danger">{t('adminUi.accountDeletion.executeHeading')}</h3>
        <p className="mb-3 text-sm text-[rgb(var(--c-text))]">
          {t('adminUi.accountDeletion.executeWarn')}
        </p>
        <p className="mb-3 text-xs text-[rgb(var(--c-text-muted))]">
          {t('adminUi.accountDeletion.executeNote')}
        </p>
        <button
          disabled={busy || !canProcess}
          className={buttonClass('danger', 'px-5 text-sm')}
          onClick={() => act('process', {}, t('adminUi.accountDeletion.processed'))}
        >
          {isCompany ? t('adminUi.accountDeletion.deleteCompany') : t('adminUi.accountDeletion.deletePersonal')}
        </button>
        {!canProcess ? (
          <p className="mt-2 text-xs text-[rgb(var(--c-text-muted))]">
            {t('adminUi.accountDeletion.mustConfirmFirst')}
          </p>
        ) : null}
      </div>

      {/* Audit trail */}
      <div className={box}>
        <h3 className="mb-3 text-base font-semibold text-[rgb(var(--c-text))]">{t('adminUi.accountDeletion.history')}</h3>
        <ul className="space-y-2 text-sm text-[rgb(var(--c-text))]">
          {(r.events ?? []).map((e: any, i: number) => (
            <li key={i} className="flex flex-wrap gap-x-3 border-b border-[rgb(var(--c-border))] pb-2">
              <span className="font-medium">{e.action}</span>
              <span className="text-xs text-[rgb(var(--c-text-muted))]">
                {e.from_status ? `${e.from_status} → ` : ''}{e.to_status || ''}
              </span>
              <span className="text-xs text-[rgb(var(--c-text-muted))]">{e.actor_type}{e.actor_id ? ` #${e.actor_id}` : ''}</span>
              <span className="ml-auto text-xs text-[rgb(var(--c-text-muted))]">{e.at}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default AccountDeletionDetail;
