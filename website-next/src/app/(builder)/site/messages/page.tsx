'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { BuilderShell, Forbidden, Notice, useRequireAuth } from '@/components/builder/Shell';
import { useT } from '@/i18n';
import { ApiError, builderFetch } from '@/lib/builder-api';
import type { MessagesResponse } from '@/lib/site-types';

export default function MessagesPage() {
  const ready = useRequireAuth();
  const router = useRouter();
  const { t } = useT();

  const [messages, setMessages] = useState<MessagesResponse['messages']>([]);
  const [meta, setMeta] = useState<MessagesResponse['meta'] | null>(null);
  const [unread, setUnread] = useState(0);
  const [page, setPage] = useState(1);
  const [forbidden, setForbidden] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await builderFetch<MessagesResponse>(`/messages?page=${page}`);
      setMessages(res.messages);
      setMeta(res.meta);
      setUnread(res.unread ?? res.messages.filter((m) => !m.is_read).length);
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) setForbidden(true);
      else if (e instanceof ApiError && e.status === 401) router.replace('/site/login');
      else setNotice({ kind: 'err', text: 'Could not load the messages.' });
    }
  }, [router, page]);

  useEffect(() => { if (ready) void load(); }, [ready, load]);

  async function setRead(id: number, read: boolean) {
    setBusy(true);
    try {
      await builderFetch(`/messages/${id}/read`, { method: 'POST', body: JSON.stringify({ read }) });
      await load();
    } catch (e) {
      setNotice({ kind: 'err', text: e instanceof ApiError ? e.message : 'Could not update.' });
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    if (!window.confirm(t('Delete this message?'))) return;
    setBusy(true);
    try {
      await builderFetch(`/messages/${id}`, { method: 'DELETE' });
      await load();
    } catch (e) {
      setNotice({ kind: 'err', text: e instanceof ApiError ? e.message : 'Could not delete.' });
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return null;
  if (forbidden) return <BuilderShell title={t('Messages')}><Forbidden /></BuilderShell>;

  return (
    <BuilderShell title={t('Contact messages')}>
      {notice && <Notice kind={notice.kind}>{t(notice.text)}</Notice>}

      {meta && meta.total > 0 && (
        <p className="b-muted" data-testid="messages-unread">
          {unread > 0 ? t('{{n}} unread', { n: unread }) : t('All messages read')}
        </p>
      )}

      {messages.length === 0 && <div className="b-card b-muted">{t('No messages yet.')}</div>}

      {messages.map((message) => {
        const replySubject = encodeURIComponent(`Re: ${message.subject || t('Your message')}`);
        return (
          <div className="b-card" key={message.id} data-testid="message-item">
            <div style={{ display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
              <strong>{message.name}</strong>
              {!message.is_read && <span className="b-pill">{t('new')}</span>}
              <span className="b-muted">{message.email ?? ''} {message.phone ?? ''}</span>
              <span style={{ marginLeft: 'auto' }} className="b-muted">
                {message.created_at ? new Date(message.created_at).toLocaleString() : ''}
              </span>
            </div>
            {message.subject && <p style={{ margin: '8px 0 4px' }}><strong>{message.subject}</strong></p>}
            <p style={{ whiteSpace: 'pre-wrap' }}>{message.message}</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {message.email && (
                <a className="b-btn" href={`mailto:${message.email}?subject=${replySubject}`}>{t('Reply by email')}</a>
              )}
              {message.phone && (
                <a className="b-btn" href={`tel:${message.phone.replace(/[^\d+]/g, '')}`}>{t('Call')}</a>
              )}
              <button className="b-btn" disabled={busy} onClick={() => setRead(message.id, !message.is_read)}>
                {message.is_read ? t('Mark as unread') : t('Mark as read')}
              </button>
              <button className="b-btn b-btn--danger" disabled={busy} onClick={() => remove(message.id)}>{t('Delete')}</button>
            </div>
          </div>
        );
      })}

      {meta && meta.last_page > 1 && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className="b-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('Newer')}</button>
          <span className="b-muted">
            {t('Page {{current}} of {{last}} · {{total}} messages', { current: meta.current_page, last: meta.last_page, total: meta.total })}
          </span>
          <button className="b-btn" disabled={page >= meta.last_page} onClick={() => setPage(page + 1)}>{t('Older')}</button>
        </div>
      )}
    </BuilderShell>
  );
}
