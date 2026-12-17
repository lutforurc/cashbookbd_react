import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { FiMessageSquare, FiSave } from 'react-icons/fi';

import { Button } from '../../../pages/UiElements/CustomButtons';
import { buttonClass } from '../../../theme/buttonStyles';
import { fieldClass } from '../../../theme/fieldStyles';
import { confirmDialog } from '../../utils/components/confirmDialog';
import httpService from '../../services/httpService';
import { API_ADMIN_TENANT_REMINDERS_URL } from '../../services/apiRoutes';

/** The switch for the expiry text messages, their wording and today's list. */
const ReminderPanel = () => {
  const [data, setData] = useState<any>(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const response = await httpService.get(API_ADMIN_TENANT_REMINDERS_URL);
      const next = response?.data?.data?.data;
      setData(next);
      setMessage(next?.message ?? '');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not load the SMS setting.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const save = async (enabled: boolean) => {
    if (enabled && !data?.enabled) {
      const ok = await confirmDialog(
        'Switch on expiry SMS? Companies will be texted 7 days before, 1 day before and on the end date.',
        { confirmLabel: 'Switch on', className: 'bg-success hover:opacity-90' },
      );
      if (!ok) return;
    }
    setSaving(true);
    try {
      await httpService.post(API_ADMIN_TENANT_REMINDERS_URL, { enabled, message });
      toast.success('Saved.');
      load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  if (!data) return null;

  return (
    <div className="mt-4 rounded-lg border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4 text-sm shadow-default">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <FiMessageSquare /> Expiry SMS
          <span className={`rounded-full px-2.5 py-0.5 text-xs ${data.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
            {data.enabled ? 'ON' : 'OFF'}
          </span>
        </h2>
        <Button
          type="button"
          disabled={saving}
          onClick={() => save(!data.enabled)}
          className={buttonClass(data.enabled ? 'danger' : 'success', 'px-4 text-sm')}
        >
          {data.enabled ? 'Switch off' : 'Switch on'}
        </Button>
      </div>
      <p className="mb-2 text-xs text-slate-500">
        Sent daily at 10:00, 7 days before, 1 day before and on the end date. {'{company}'}, {'{date}'} and {'{days}'} are filled in.
        Each message costs SMS balance.
      </p>
      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={3}
        maxLength={500}
        className={fieldClass(undefined, 'h-auto! w-full py-2 text-sm')}
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-slate-500">
          Due today: <b>{data.due.length}</b>
          {data.due.length ? ` (${data.due.map((d: any) => d.name).join(', ')})` : ''}
        </span>
        <Button type="button" disabled={saving} onClick={() => save(data.enabled)} className={buttonClass('default', 'gap-1.5 px-4 text-sm')}>
          <FiSave /> Save message
        </Button>
      </div>
    </div>
  );
};

export default ReminderPanel;
