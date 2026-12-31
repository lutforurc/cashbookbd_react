import { useCallback, useEffect, useMemo, useState } from 'react';
import { FiRefreshCw } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';

import HelmetTitle from '../../utils/others/HelmetTitle';
import { tabPill } from '../../utils/others/RouteTabs';
import { appDayjsFormat } from '../../utils/utils-functions/appDate';
import httpService from '../../services/httpService';
import {
  API_ADMIN_SUPPORT_REFUSAL_STATS_URL,
  API_ADMIN_SUPPORT_REPORTS_URL,
} from '../../services/apiRoutes';
import { TABLE_HEAD } from '../../../theme/surfaceStyles';
import { buttonClass } from '../../../theme/buttonStyles';
import { FIELD_OPTION, FIELD_SELECT, FIELD_TEXTAREA } from '../../../theme/fieldStyles';
import { Select } from '../../utils/fields/FormControls';
import { Button } from '../../../pages/UiElements/CustomButtons';
import { explainRefusal, explainServerError, isBackgroundRoute, isEmptyListMessage } from '../../../lib/whyFailed';
import ToggleSwitch from '../../utils/utils-functions/ToggleSwitch';
import ServerHealthTab from './ServerHealthTab';
import SearchInput from '../../utils/fields/SearchInput';
import HeldPane from '../../utils/others/HeldPane';

const STATUSES = ['open', 'seen', 'solved'] as const;
type Status = (typeof STATUSES)[number];
type Tab = 'reports' | 'counts' | 'health';

const statusClass: Record<string, string> = {
  open: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
  seen: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  solved: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
};

const PER_PAGE = 20;

/**
 * The API wraps lists in its own envelope (foundData) and may or may not
 * paginate. Find the rows and the page count wherever they sit rather than
 * guess one shape.
 */
const readList = (node: any, depth = 0): { rows: any[]; lastPage: number; total: number | null } => {
  if (Array.isArray(node)) return { rows: node, lastPage: 1, total: node.length };
  if (!node || typeof node !== 'object' || depth > 4) return { rows: [], lastPage: 1, total: null };

  if (Array.isArray(node.data) && (node.last_page !== undefined || node.total !== undefined)) {
    return { rows: node.data, lastPage: Number(node.last_page) || 1, total: node.total ?? null };
  }

  for (const key of ['reports', 'refusals', 'stats', 'items', 'rows']) {
    if (Array.isArray(node[key])) {
      return { rows: node[key], lastPage: Number(node.last_page) || 1, total: node.total ?? node[key].length };
    }
  }

  return readList(node.data, depth + 1);
};

const when = (value?: string | null) => {
  if (!value) return '-';
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format(appDayjsFormat()) : '-';
};

/** `only` = opened as its own page (Server Management), so there is no tab bar. */
const ProblemReports = ({ only }: { only?: 'counts' }) => {
  // The owner reaches Refusal Counts and Server Health from the sidebar instead.
  const inMenu = useSelector((state: any) => Boolean(state.settings?.data?.is_tenant_admin));
  const { t, i18n } = useTranslation();
  const bn = (i18n.language || 'en').startsWith('bn');

  const [tab, setTab] = useState<Tab>(only ?? 'reports');
  const [status, setStatus] = useState('');
  const [source, setSource] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  // Refusal Counts: "No … found" answers are kept out of sight unless asked for.
  const [showEmptyLists, setShowEmptyLists] = useState(false);
  const [page, setPage] = useState(1);
  const [sources, setSources] = useState<string[]>([]);

  const [rows, setRows] = useState<any[]>([]);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<number | null>(null);
  // false when the signed-in user is not the platform owner: they see only their own reports, read-only.
  const [isOwner, setIsOwner] = useState(true);
  // only the account named in SUPPORT_SERVER_HEALTH_EMAILS sees the Server Health tab.
  const [canHealth, setCanHealth] = useState(false);
  const [replyId, setReplyId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replySolved, setReplySolved] = useState(false);
  const [replyState, setReplyState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');

  const load = useCallback(async () => {
    if (tab === 'health') return;
    setLoading(true);

    try {
      const params: Record<string, any> = { page, per_page: PER_PAGE };

      if (tab === 'reports') {
        if (status) params.status = status;
        if (source) params.source_client = source;
      }
      if (query) params.search = query;

      const response = await httpService.get(
        tab === 'reports' ? API_ADMIN_SUPPORT_REPORTS_URL : API_ADMIN_SUPPORT_REFUSAL_STATS_URL,
        { params },
      );
      const list = readList(response?.data);
      // The API wraps its payload twice: body.data.data = { reports, is_owner, can_server_health, ... }.
      const payload = response?.data?.data?.data ?? response?.data?.data ?? {};
      if (payload.is_owner !== undefined) setIsOwner(Boolean(payload.is_owner));
      if (tab === 'reports') setCanHealth(Boolean(payload.can_server_health));

      setRows(list.rows);
      setLastPage(list.lastPage);
      setTotal(list.total);

      if (tab === 'reports') {
        setSources((known) => [
          ...new Set([...known, ...list.rows.map((row: any) => row?.source_client).filter(Boolean)]),
        ]);
      }
    } catch {
      setRows([]);
      toast.error(t('problemReports.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [tab, status, source, query, page, t]);

  useEffect(() => {
    load();
  }, [load]);

  const changeStatus = async (row: any, next: Status) => {
    setSavingId(row.id);

    try {
      const response = await httpService.put(`${API_ADMIN_SUPPORT_REPORTS_URL}/${row.id}/status`, {
        status: next,
      });

      if (response?.data?.success === false) {
        toast.error(response?.data?.message || t('problemReports.statusFailed'));
      } else {
        setRows((current) => current.map((one) => (one.id === row.id ? { ...one, status: next } : one)));
        toast.success(t('problemReports.statusSaved'));
      }
    } catch {
      toast.error(t('problemReports.statusFailed'));
    } finally {
      setSavingId(null);
    }
  };

  const openReply = (row: any) => {
    setReplyId(row.id);
    setReplyText(row.reply || '');
    setReplySolved(false);
    setReplyState('idle');
  };

  const sendReply = async (row: any) => {
    setReplyState('sending');

    try {
      const response = await httpService.put(`${API_ADMIN_SUPPORT_REPORTS_URL}/${row.id}/reply`, {
        reply: replyText.trim(),
        mark_solved: replySolved,
      });
      const saved = response?.data?.data?.data;

      if (response?.data?.success === false || !saved) {
        setReplyState('failed');
        return;
      }

      setRows((current) =>
        current.map((one) =>
          one.id === row.id
            ? { ...one, status: saved.status, reply: saved.reply, replied_at: saved.replied_at }
            : one,
        ),
      );
      setReplyState('sent');
    } catch {
      setReplyState('failed');
    }
  };

  const switchTab = (next: Tab) => {
    setTab(next);
    setPage(1);
    setRows([]);
    setTotal(null);
  };

  const statusLabel = useMemo(
    () => ({
      open: t('problemReports.statusOpen'),
      seen: t('problemReports.statusSeen'),
      solved: t('problemReports.statusSolved'),
    }),
    [t],
  );

  const explained = (message: string) => {
    const hit = explainRefusal(message);
    return hit ? (bn ? hit.bn : hit.en) : null;
  };

  /**
   * A Refusal Counts message in plain words: what happened, the likely cause and
   * what to do, with the server's own (masked) sentence kept underneath.
   */
  /**
   * The Refusal Counts rows on screen.
   *
   * ⚠️ FILTERED HERE, NOT BY THE API. refusal-stats answers with at most 100
   * rows, unpaged, and takes no search -- the box used to send one and get the
   * whole list back. So the search is matched here, on the message and the
   * route, and the empty-list answers (isEmptyListMessage) are set aside unless
   * the switch above the table asks for them.
   */
  const emptyListCount = tab === 'counts' ? rows.filter((row) => isEmptyListMessage(row?.message)).length : 0;
  const countRows = tab !== 'counts'
    ? rows
    : rows.filter((row) => {
        if (!showEmptyLists && isEmptyListMessage(row?.message)) return false;
        if (!query) return true;
        const needle = query.toLowerCase();
        return [row?.message, row?.route].some((text) => String(text ?? '').toLowerCase().includes(needle));
      });

  const countMessage = (message: string) => {
    const id = explainServerError(message);
    const refusal = id ? null : explainRefusal(message);

    if (!id && !refusal) return message;

    const lines = id
      ? [
          [t('problemReports.explainWhat'), t(`problemReports.serverErrors.${id}.what`)],
          [t('problemReports.explainCause'), t(`problemReports.serverErrors.${id}.cause`)],
          [t('problemReports.explainFix'), t(`problemReports.serverErrors.${id}.fix`)],
        ]
      : [
          [t('problemReports.explainWhat'), bn ? refusal!.bn : refusal!.en],
          [t('problemReports.explainFix'), bn ? refusal!.fix.bn : refusal!.fix.en],
        ];

    return (
      <>
        <dl className="space-y-1">
          {lines.map(([label, text]) => (
            <div key={label}>
              <dt className="inline font-semibold">{label}: </dt>
              <dd className="inline">{text}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold">{t('problemReports.originalMessage')}: </span>
          {message}
        </div>
      </>
    );
  };

  return (
    <div className="text-slate-900 dark:text-[rgb(var(--c-text))]">
      <HelmetTitle
        title={only ? t('problemReports.tabCounts') : t('problemReports.title')}
        helpTopic="admin-support-reports"
      />

      <div className={only || inMenu ? 'hidden' : 'mb-3 flex flex-wrap items-center gap-2'}>
        <button type="button" onClick={() => switchTab('reports')} className={tabPill(tab === 'reports')}>
          {t('problemReports.tabReports')}
        </button>
        {isOwner ? (
          <button type="button" onClick={() => switchTab('counts')} className={tabPill(tab === 'counts')}>
            {t('problemReports.tabCounts')}
          </button>
        ) : null}
        {canHealth ? (
          <button type="button" onClick={() => switchTab('health')} className={tabPill(tab === 'health')}>
            {t('problemReports.tabHealth')}
          </button>
        ) : null}
      </div>

      <HeldPane switchKey={tab}>
      {tab === 'health' && canHealth ? <ServerHealthTab /> : (
      <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
        <div className="flex flex-wrap items-center gap-2 border-b border-[rgb(var(--c-border))] px-3 py-3">
          {tab === 'reports' ? (
            <>
              <Select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
                aria-label={t('problemReports.status')}
                className={`${FIELD_SELECT} w-full rounded-sm px-3 text-sm sm:w-40`}
              >
                <option value="" className={FIELD_OPTION}>{t('problemReports.allStatus')}</option>
                {STATUSES.map((one) => (
                  <option key={one} value={one} className={FIELD_OPTION}>{statusLabel[one]}</option>
                ))}
              </Select>
              {isOwner ? (
              <Select
                value={source}
                onChange={(event) => {
                  setSource(event.target.value);
                  setPage(1);
                }}
                aria-label={t('problemReports.source')}
                className={`${FIELD_SELECT} w-full rounded-sm px-3 text-sm sm:w-40`}
              >
                <option value="" className={FIELD_OPTION}>{t('problemReports.allSources')}</option>
                {sources.map((one) => (
                  <option key={one} value={one} className={FIELD_OPTION}>{one}</option>
                ))}
              </Select>
              ) : null}
            </>
          ) : null}
          <form
            className="flex min-w-0 flex-1 gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setQuery(search.trim());
            }}
          >
            {/* The project's own search box; Enter submits the form, as the button does. */}
            <div className="min-w-0 flex-1">
              <SearchInput
                id="problem-reports-search"
                search={search}
                setSearchValue={setSearch}
                placeholder={t('problemReports.searchPlaceholder')}
                className="w-full"
              />
            </div>
            <button type="submit" className={buttonClass('default', 'px-4')}>
              {t('problemReports.search')}
            </button>
          </form>
          <Button
            type="button"
            onClick={load}
            className={buttonClass('outline', 'w-8 shrink-0')}
            aria-label={t('problemReports.refresh')}
            title={t('problemReports.refresh')}
          >
            <FiRefreshCw className={loading ? 'animate-spin' : ''} />
          </Button>
          {tab === 'counts' && emptyListCount > 0 ? (
            <span title={t('problemReports.emptyListsHint')}>
              <ToggleSwitch
                label={t('problemReports.showEmptyLists', { count: emptyListCount })}
                checked={showEmptyLists}
                onChange={setShowEmptyLists}
              />
            </span>
          ) : null}
        </div>

        <div className="overflow-x-auto">
          {tab === 'reports' ? (
            <table className="w-full min-w-[900px] border-collapse text-sm">
              <thead className={`${TABLE_HEAD} text-xs font-bold uppercase`}>
                <tr>
                  <th className="px-3 py-3 text-left">{t('problemReports.when')}</th>
                  <th className="px-3 py-3 text-left">{t('problemReports.screen')}</th>
                  <th className="px-3 py-3 text-left">{t('problemReports.message')}</th>
                  <th className="px-3 py-3 text-left">{t('problemReports.user')}</th>
                  <th className="px-3 py-3 text-left">{t('problemReports.voucher')}</th>
                  <th className="px-3 py-3 text-left">{t('problemReports.note')}</th>
                  <th className="px-3 py-3 text-left">{t('problemReports.source')}</th>
                  <th className="px-3 py-3 text-left">{t('problemReports.status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-strokedark">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      {loading ? t('problemReports.loading') : t('problemReports.empty')}
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.id} className="align-top">
                      <td className="whitespace-nowrap px-3 py-3">{when(row.created_at)}</td>
                      <td className="max-w-[14rem] break-words px-3 py-3">{row.screen || '-'}</td>
                      <td className="max-w-md break-words px-3 py-3">
                        <div className="font-medium">{row.message}</div>
                        {row.detail ? (
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{row.detail}</div>
                        ) : null}
                        {explained(row.message) ? (
                          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {explained(row.message)}
                          </div>
                        ) : null}
                        {row.reply ? (
                          <div className="mt-2 rounded border border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))] px-2 py-1 text-xs">
                            <div className="font-semibold text-[rgb(var(--c-text-muted))]">
                              {t('problemReports.yourReply')} · {when(row.replied_at)}
                            </div>
                            <div className="whitespace-pre-wrap break-words">{row.reply}</div>
                          </div>
                        ) : null}
                        {replyId === row.id ? (
                          <div className="mt-2 space-y-2">
                            <textarea
                              value={replyText}
                              onChange={(event) => setReplyText(event.target.value.slice(0, 2000))}
                              rows={3}
                              aria-label={t('problemReports.reply')}
                              placeholder={t('problemReports.replyPlaceholder')}
                              className={`${FIELD_TEXTAREA} w-full px-3 py-2 text-sm`}
                            />
                            <label className="flex items-center gap-2 text-xs">
                              <input
                                type="checkbox"
                                checked={replySolved}
                                onChange={(event) => setReplySolved(event.target.checked)}
                              />
                              {t('problemReports.markSolved')}
                            </label>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={replyState === 'sending' || !replyText.trim()}
                                onClick={() => sendReply(row)}
                                className={buttonClass('default', 'px-4')}
                              >
                                {replyState === 'sending' ? t('problemReports.sending') : t('problemReports.send')}
                              </button>
                              <button type="button" onClick={() => setReplyId(null)} className={buttonClass('outline', 'px-4')}>
                                {t('problemReports.closeReply')}
                              </button>
                              {replyState === 'sent' ? (
                                <span role="status" className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                  {t('problemReports.replySent')}
                                </span>
                              ) : null}
                              {replyState === 'failed' ? (
                                <span role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                                  {t('problemReports.replyFailed')}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        ) : null}
                      </td>
                      <td className="px-3 py-3">{row.user_name || (row.user_id ? `#${row.user_id}` : '-')}</td>
                      <td className="whitespace-nowrap px-3 py-3">{row.voucher_ref || '-'}</td>
                      <td className="max-w-xs break-words px-3 py-3">{row.client_note || '-'}</td>
                      <td className="whitespace-nowrap px-3 py-3">{row.source_client || '-'}</td>
                      <td className="px-3 py-3">
                        {!isOwner ? (
                          <span className={`text-xs font-bold ${statusClass[row.status || 'open'] || ''}`}>
                            {statusLabel[(row.status || 'open') as Status]}
                          </span>
                        ) : (
                        <>
                        <Select
                          value={row.status || 'open'}
                          disabled={savingId === row.id}
                          onChange={(event) => changeStatus(row, event.target.value as Status)}
                          aria-label={t('problemReports.status')}
                          className={`${FIELD_SELECT} w-32 rounded-sm px-2 text-xs font-bold ${statusClass[row.status || 'open'] || ''}`}
                        >
                          {STATUSES.map((one) => (
                            <option key={one} value={one} className={FIELD_OPTION}>{statusLabel[one]}</option>
                          ))}
                        </Select>
                        <button
                          type="button"
                          onClick={() => openReply(row)}
                          className={`${buttonClass('outline', 'mt-2 px-3')} w-32`}
                        >
                          {t('problemReports.reply')}
                        </button>
                        </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead className={`${TABLE_HEAD} text-xs font-bold uppercase`}>
                <tr>
                  <th className="px-3 py-3 text-left">{t('problemReports.message')}</th>
                  <th className="px-3 py-3 text-left">{t('problemReports.route')}</th>
                  <th className="px-3 py-3 text-right">{t('problemReports.hits')}</th>
                  <th className="px-3 py-3 text-left">{t('problemReports.lastSeen')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-strokedark">
                {countRows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                      {loading ? t('problemReports.loading') : t('problemReports.empty')}
                    </td>
                  </tr>
                ) : (
                  countRows.map((row, index) => (
                    <tr key={row.id ?? `${row.message}-${row.route}-${index}`} className="align-top">
                      <td className="max-w-md break-words px-3 py-3">{countMessage(row.message)}</td>
                      <td className="break-words px-3 py-3">
                        {isBackgroundRoute(row.route) ? (
                          <span title={t('problemReports.routeBackgroundHint')}>
                            <span className="font-medium">{t('problemReports.routeBackground')}</span>
                            <span className="block text-xs text-slate-500 dark:text-slate-400">{row.route || '/unknown'}</span>
                          </span>
                        ) : (
                          row.route || '-'
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums">{row.hits ?? 0}</td>
                      <td className="whitespace-nowrap px-3 py-3">{when(row.last_seen)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[rgb(var(--c-border))] px-3 py-3 text-sm">
          <span>{tab === 'counts' ? t('problemReports.total', { count: countRows.length }) : total !== null ? t('problemReports.total', { count: total }) : ''}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className={buttonClass('outline', 'px-3')}
            >
              {t('problemReports.previous')}
            </button>
            <span>{t('problemReports.pageOf', { page, last: lastPage })}</span>
            <button
              type="button"
              disabled={page >= lastPage || loading}
              onClick={() => setPage((current) => current + 1)}
              className={buttonClass('outline', 'px-3')}
            >
              {t('problemReports.next')}
            </button>
          </div>
        </div>
      </div>
      )}
      </HeldPane>
    </div>
  );
};

export default ProblemReports;
