import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { FiSend, FiTrash2 } from 'react-icons/fi';

import { buttonClass, rowActionClass } from '../../../theme/buttonStyles';
import { fieldClass } from '../../../theme/fieldStyles';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { Input, Select } from '../../utils/fields/FormControls';
import InputElement from '../../utils/fields/InputElement';
import { confirmDialog } from '../../utils/components/confirmDialog';
import httpService from '../../services/httpService';
import { API_ADMIN_TENANT_ANNOUNCEMENTS_URL } from '../../services/apiRoutes';
import { Pill, Row, TONE, when } from './tenantKit';

const empty = { title: '', message: '', tone: 'info', expires_at: '' };
const tones: Record<string, string> = { info: TONE.info, success: TONE.good, warning: TONE.warn, danger: TONE.bad };
const card = 'rounded-lg border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4 shadow-default';

/** One message into every client's notification bell. */
const Announcements = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [form, setForm] = useState({ ...empty });
  const [sending, setSending] = useState(false);

  const load = async () => {
    try {
      const response = await httpService.get(API_ADMIN_TENANT_ANNOUNCEMENTS_URL);
      setRows(response?.data?.data?.data?.announcements ?? []);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not load announcements.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const change = (name: keyof typeof empty) => (e: any) => setForm((f) => ({ ...f, [name]: e.target.value }));

  const send = async () => {
    if (!form.title.trim() || !form.message.trim()) {
      toast.info('Please write a title and a message.');
      return;
    }
    const ok = await confirmDialog(`Send "${form.title}" to every user of every client?`, {
      confirmLabel: 'Send',
      className: 'bg-success hover:opacity-90',
    });
    if (!ok) return;
    setSending(true);
    try {
      const response = await httpService.post(API_ADMIN_TENANT_ANNOUNCEMENTS_URL, { ...form, expires_at: form.expires_at || null });
      toast.success(response?.data?.message || 'Sent.');
      setForm({ ...empty });
      load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not send.');
    } finally {
      setSending(false);
    }
  };

  const remove = async (row: Row) => {
    if (!(await confirmDialog(`Remove "${row.title}" from every client?`))) return;
    try {
      await httpService.post(`${API_ADMIN_TENANT_ANNOUNCEMENTS_URL}/remove`, { title: row.title, created_at: row.created_at });
      load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not remove.');
    }
  };

  return (
    <div className="space-y-4 text-sm text-slate-900 dark:text-[rgb(var(--c-text))]">
      <HelmetTitle title="Announcements" />

      <div className={`${card} space-y-3`}>
        <h2 className="text-lg font-bold">New announcement</h2>
        <Input value={form.title} onChange={change('title')} placeholder="Title" maxLength={200} className={fieldClass(undefined, 'w-full')} />
        <textarea
          value={form.message}
          onChange={change('message')}
          placeholder="Message"
          rows={4}
          maxLength={2000}
          className={fieldClass(undefined, 'h-auto! w-full py-2')}
        />
        <div className="flex flex-wrap items-end gap-3">
          <label>
            <span className="mb-1 block font-medium">Colour</span>
            <Select value={form.tone} onChange={change('tone')} className={fieldClass(undefined, 'w-36')}>
              {Object.keys(tones).map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Select>
          </label>
          <label>
            <span className="mb-1 block font-medium">Show until (optional)</span>
            <InputElement type="date" value={form.expires_at} onChange={change('expires_at')} className="w-44" />
          </label>
          <ButtonLoading onClick={send} buttonLoading={sending} label="Send to all" icon={<FiSend />} className="ml-auto px-6" />
        </div>
      </div>

      <div className={card}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-bold">Sent</h2>
          <Button type="button" onClick={load} className={buttonClass('outline', 'px-3')}>Refresh</Button>
        </div>
        {rows.length === 0 ? (
          <p className="py-6 text-center text-slate-500">Nothing sent yet.</p>
        ) : (
          rows.map((row) => (
            <div key={`${row.created_at}|${row.title}`} className="mb-2 flex items-start justify-between gap-3 rounded border border-[rgb(var(--c-border))] p-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Pill text={row.tone} tone={tones[row.tone] ?? TONE.info} />
                  <b>{row.title}</b>
                </div>
                <p className="mt-1 whitespace-pre-line">{row.message}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {when(row.created_at)} · {row.clients} client(s)
                </p>
              </div>
              <Button type="button" onClick={() => remove(row)} className={rowActionClass('outline', 'gap-1 whitespace-nowrap')}>
                <FiTrash2 /> Remove
              </Button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Announcements;
