import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import httpService from '../../services/httpService';
import { API_OFFICE_HOURS_URL } from '../../services/apiRoutes';
import { extractApiErrorMessage } from '../user/userSlice';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * The company's own office hours. Admins are notified when a voucher is saved
 * outside them. Leave Start empty to switch the check off -- nothing is assumed
 * for a company that sets nothing.
 */
const OfficeHours: React.FC = () => {
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [off, setOff] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    httpService.get(API_OFFICE_HOURS_URL).then((res) => {
      const d = res.data?.data?.data;
      if (!d) return;
      setStart(d.start || '');
      setEnd(d.end || '');
      setOff(Array.isArray(d.off) ? d.off.map(Number) : []);
    });
  }, []);

  const save = async () => {
    if (start && !end) {
      toast.error('Please set the end time too.');
      return;
    }
    setSaving(true);
    try {
      const { data } = await httpService.post(API_OFFICE_HOURS_URL, {
        start: start || null,
        end: start ? end : null,
        off,
      });
      if (data?.success) toast.success(data.message || 'Saved.');
      else toast.error(extractApiErrorMessage(data, 'Could not save.'));
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err?.response?.data, 'Could not save.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <HelmetTitle title="Office Hours" />
      <p className="text-sm text-[rgb(var(--c-text-muted))]">
        Admins are notified when a voucher is saved outside these hours. Leave
        Start empty to turn this off.
      </p>
      <div className="grid grid-cols-2 gap-4">
        <label className="text-sm">
          Start
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} className="mt-1 w-full rounded border p-2" />
        </label>
        <label className="text-sm">
          End
          <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className="mt-1 w-full rounded border p-2" />
        </label>
      </div>
      <div>
        <div className="mb-1 text-sm">Closed days</div>
        <div className="flex flex-wrap gap-3">
          {DAYS.map((name, i) => (
            <label key={name} className="flex items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                checked={off.includes(i)}
                onChange={(e) => setOff(e.target.checked ? [...off, i] : off.filter((d) => d !== i))}
              />
              {name}
            </label>
          ))}
        </div>
      </div>
      <ButtonLoading onClick={save} buttonLoading={saving} label="Save" className="w-full justify-center" />
    </div>
  );
};

export default OfficeHours;
