import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import dayjs from 'dayjs';
import { FiSave } from 'react-icons/fi';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../utils/fields/DatePicker';
import InputElement from '../../utils/fields/InputElement';
import { Textarea } from '../../utils/fields/FormControls';
import { FIELD_LABEL, FIELD_TEXTAREA } from '../../../theme/fieldStyles';
import httpService from '../../services/httpService';
import { API_HALKHATA_URL } from '../../services/apiRoutes';
import routes from '../../services/appRoutes';
import { failToast, unwrap } from '../quotation/quotationShared';

/** The text every new halkhata starts with. The branch name is added by the server on every SMS. */
export const DEFAULT_MESSAGE =
  'প্রিয় {{party_name}}, শুভ নববর্ষ! {{event_date}} তারিখে আমাদের হালখাতায় আপনাকে আমন্ত্রণ।[[ স্থান: {{venue}}।]] আপনার বকেয়া {{due}} টাকা।';

/** The same fill the server does: {{x}} replaced, a [[...]] part dropped when its placeholder is empty. */
export const renderMessage = (body: string, data: Record<string, string>) =>
  body
    .replace(/\[\[(.*?)\]\]/gs, (_m, part: string) =>
      [...part.matchAll(/{{\s*(\w+)\s*}}/g)].every((p) => data[p[1]]) ? part : '',
    )
    .replace(/{{\s*(\w+)\s*}}/g, (m, key: string) => data[key] || m)
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

/** SMS parts the provider bills: Bangla (Unicode) is 70 a part, 67 when split; plain text 160 / 153. */
export const smsParts = (text: string) => {
  const unicode = /[^\x00-\x7F]/.test(text);
  const [one, many] = unicode ? [70, 67] : [160, 153];
  return text.length <= one ? 1 : Math.ceil(text.length / many);
};

const toDate = (v: any) => (v ? dayjs(v).toDate() : null);
const iso = (d: Date | null) => (d ? dayjs(d).format('YYYY-MM-DD') : '');

/** New / Edit Halkhata: the event, its collection window and its message. */
const HalkhataForm = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const editing = Boolean(id);
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState<Date | null>(null);
  const [venue, setVenue] = useState('');
  const [collectFrom, setCollectFrom] = useState<Date | null>(null);
  const [collectTo, setCollectTo] = useState<Date | null>(null);
  const [minDue, setMinDue] = useState('1');
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    httpService
      .get(`${API_HALKHATA_URL}/show/${id}`)
      .then((res) => {
        const c = unwrap(res);
        setTitle(c.title ?? '');
        setEventDate(toDate(c.event_date));
        setVenue(c.venue ?? '');
        setCollectFrom(toDate(c.collect_from));
        setCollectTo(toDate(c.collect_to));
        setMinDue(String(Number(c.min_due) || 0));
        setMessage(c.message ?? DEFAULT_MESSAGE);
      })
      .catch((error) => failToast(error, t('halkhata:loadFailed')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const preview = renderMessage(message, {
    party_name: t('halkhata:sampleParty'),
    due: '12,500',
    event_date: eventDate ? dayjs(eventDate).format('DD/MM/YYYY') : '14/04/2027',
    venue,
  });

  const save = async () => {
    if (!title.trim() || !eventDate || !collectFrom || !collectTo || !message.trim()) {
      toast.error(t('halkhata:needFields'));
      return;
    }
    if (collectTo < collectFrom) {
      toast.error(t('halkhata:windowOrder'));
      return;
    }
    setSaving(true);
    try {
      const body = {
        title: title.trim(),
        event_date: iso(eventDate),
        venue: venue.trim() || null,
        collect_from: iso(collectFrom),
        collect_to: iso(collectTo),
        min_due: Number(minDue) || 0,
        message: message.trim(),
      };
      const saved = unwrap(await httpService.post(editing ? `${API_HALKHATA_URL}/update/${id}` : `${API_HALKHATA_URL}/store`, body));
      toast.success(t('halkhata:saved'));
      navigate(editing ? routes.halkhata_list : routes.halkhata_invite.replace(':id', String(saved?.id)));
    } catch (error) {
      failToast(error, t('halkhata:saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const dateField = (fieldId: string, label: string, value: Date | null, set: (d: Date | null) => void) => (
    <InputDatePicker
      id={fieldId}
      name={fieldId}
      label={label}
      selectedDate={value}
      setSelectedDate={set}
      setCurrentDate={() => undefined}
      className="w-full"
    />
  );

  return (
    <div className="pb-6 max-w-3xl">
      <HelmetTitle title={editing ? t('halkhata:editTitle') : t('halkhata:newHalkhata')} />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <InputElement id="hkTitle" name="title" label={t('halkhata:field.title')} placeholder={t('halkhata:field.titleHint')} value={title} onChange={(e) => setTitle(e.target.value)} />
        <InputElement id="hkVenue" name="venue" label={t('halkhata:field.venue')} value={venue} onChange={(e) => setVenue(e.target.value)} />
        {dateField('hkEventDate', t('halkhata:field.eventDate'), eventDate, setEventDate)}
        <InputElement
          id="hkMinDue"
          name="min_due"
          type="number"
          min={0}
          label={t('halkhata:field.minDue')}
          description={t('halkhata:field.minDueHint')}
          value={minDue}
          onChange={(e) => setMinDue(e.target.value)}
        />
        {dateField('hkCollectFrom', t('halkhata:field.collectFrom'), collectFrom, setCollectFrom)}
        {dateField('hkCollectTo', t('halkhata:field.collectTo'), collectTo, setCollectTo)}
      </div>
      <p className="mt-1 text-xs text-[rgb(var(--c-text-muted))]">{t('halkhata:field.windowHint')}</p>

      <label className={`${FIELD_LABEL} mt-4 block text-sm`} htmlFor="hkMessage">
        {t('halkhata:field.message')}
      </label>
      <Textarea id="hkMessage" rows={4} className={`${FIELD_TEXTAREA} w-full px-3 py-2 text-sm`} value={message} onChange={(e) => setMessage(e.target.value)} />
      <p className="mt-1 text-xs text-[rgb(var(--c-text-muted))]">
        {t('halkhata:field.placeholders')}{' '}
        {['party_name', 'due', 'event_date', 'venue'].map((p) => (
          <code key={p} className="mr-1 rounded bg-[rgb(var(--c-primary)/0.08)] px-1">{`{{${p}}}`}</code>
        ))}
      </p>

      <div className="mt-3 rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))] p-3 text-sm">
        <div className="mb-1 text-xs font-semibold text-[rgb(var(--c-text-muted))]">{t('halkhata:preview')}</div>
        <div className="whitespace-pre-wrap">{preview}</div>
        <div className="mt-2 text-xs text-[rgb(var(--c-text-muted))]">
          {t('halkhata:parts', { chars: preview.length, parts: smsParts(preview) })}
        </div>
      </div>

      <div className="mt-4">
        <ButtonLoading onClick={() => void save()} buttonLoading={saving} label={t('halkhata:save')} variant="primary" className="mr-0" icon={<FiSave className="text-lg" />} />
      </div>
    </div>
  );
};

export default HalkhataForm;
