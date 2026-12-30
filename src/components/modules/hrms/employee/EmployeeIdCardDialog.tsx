import React, { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import { FiPrinter, FiX } from 'react-icons/fi';

import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import { TAB_ACTIVE, tabPill, TabLabel } from '../../../utils/others/RouteTabs';
import InputDatePicker from '../../../utils/fields/DatePicker';
import httpService from '../../../services/httpService';
import { API_EMPLOYEE_ID_CARD_SETTINGS_URL, API_EMPLOYEE_LIST_URL } from '../../../services/apiRoutes';
import { resolveAssetUrl } from '../../../services/resolveAssetUrl';
import EmployeeIdCardsPrint, { CardLayout, IdCardSettings } from './EmployeeIdCardsPrint';
import { CardLang } from './idCardLabels';

/**
 * A choice drawn as a card in the tab pill's glow (TAB_ACTIVE, without its
 * underline): the whole row clicks, the chosen one lights up like the
 * Bangla/English pill above it.
 */
const optionCard = (active: boolean) =>
  `flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-all duration-200 ${
    active
      // Without its underline, and without its semibold: a chosen card's words
      // keep their size and weight, only the colour and glow change.
      ? TAB_ACTIVE.replace(/\safter:\S+/g, '').replace('font-semibold', '')
      : 'border-slate-400/30 text-slate-600 hover:border-blue-500/50 hover:bg-slate-500/10 dark:text-slate-300'
  }`;
const RADIO = 'h-5 w-5 shrink-0 cursor-pointer accent-blue-500';

type Filters = { status?: number; branch_id?: string | number; department_id?: string; designation_id?: number; level_ids?: any[] };

type Props = {
  open: boolean;
  onClose: () => void;
  /** Ticked rows on the list. */
  selectedIds: number[];
  /** One employee from the row's own button; hides the "who" choice. */
  single?: { id: number; name: string } | null;
  /** The list's current filters, for "everyone matching". */
  filters: Filters;
};

const isoToDate = (iso: string): Date => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
const dateToIso = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Every <img> in the print node loaded (or failed), so no photo prints blank. 8s at most. */
const imagesReady = (node: HTMLElement | null) =>
  Promise.race([
    Promise.all(
      Array.from(node?.querySelectorAll('img') || []).map((img) =>
        img.complete ? null : new Promise((done) => { img.onload = img.onerror = done; }),
      ),
    ),
    new Promise((done) => setTimeout(done, 8000)),
  ]);

const unwrap = (res: any) => res?.data?.data?.data ?? res?.data?.data;

const EmployeeIdCardDialog = ({ open, onClose, selectedIds, single, filters }: Props) => {
  const { t } = useTranslation('common');
  const env = useSelector((state: any) => state.settings?.data?.env);
  const printRef = useRef<HTMLDivElement>(null);
  const [who, setWho] = useState<'selected' | 'filtered'>('selected');
  const [lang, setLang] = useState<CardLang>('bn');
  const [layout, setLayout] = useState<CardLayout>('duplex');
  const [issueDate, setIssueDate] = useState(todayIso());
  const [settings, setSettings] = useState<IdCardSettings | null>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [printToken, setPrintToken] = useState(0);

  useEffect(() => {
    if (!open) return;
    setWho(selectedIds.length > 0 ? 'selected' : 'filtered');
    httpService
      .get(API_EMPLOYEE_ID_CARD_SETTINGS_URL)
      .then((res: any) => setSettings(unwrap(res) || null))
      .catch(() => setSettings(null));
  }, [open]);

  // Escape closes the dialog, as the X does.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handlePrint = useReactToPrint({ contentRef: printRef, documentTitle: t('hrmIdCardDlg.printTitle') });

  // Print once the fetched rows are on the page and their pictures are in.
  useEffect(() => {
    if (!printToken) return;
    imagesReady(printRef.current).then(() => {
      setBusy(false);
      handlePrint();
    });
  }, [printToken]);

  const start = async () => {
    const ids = single ? [single.id] : who === 'selected' ? selectedIds : [];
    if (!single && who === 'selected' && ids.length === 0) {
      toast.error(t('idCard.noneSelected'));
      return;
    }
    setBusy(true);
    try {
      // The list endpoint answers for one branch, so the branch filter goes along even with ids.
      const params: any = { page: 1, per_page: 5000, branch_id: filters.branch_id ?? '', status: filters.status ?? '' };
      if (ids.length) params.ids = ids.join(',');
      else Object.assign(params, { department_id: filters.department_id ?? '', designation_id: filters.designation_id ?? '', level_ids: filters.level_ids ?? [] });
      const res: any = await httpService.get(API_EMPLOYEE_LIST_URL, { params });
      const body = res?.data?.data?.data;
      const list = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
      if (list.length === 0) {
        toast.error(t('idCard.noEmployees'));
        setBusy(false);
        return;
      }
      setRows(list);
      setPrintToken((n) => n + 1);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || t('idCard.noEmployees'));
      setBusy(false);
    }
  };

  if (!open) return null;

  const missingSetup = settings && (!settings.signature_path || !(lang === 'bn' ? settings.rules_bn : settings.rules_en));
  const layouts: [CardLayout, string, string][] = [
    ['duplex', t('idCard.layoutDuplex'), t('hrmIdCardDlg.layoutDuplexHint')],
    ['side', t('idCard.layoutSide'), t('idCard.layoutSideHint')],
    ['pvc', t('idCard.layoutPvc'), t('idCard.layoutPvcHint')],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/55 px-4 py-10 backdrop-blur-[2px]">
      <div className="w-full max-w-xl border border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t('idCard.title')}</h2>
          <button type="button" onClick={onClose} title={t('idCard.close')}>
            <FiX size={20} />
          </button>
        </div>

        <div className="space-y-4 text-sm">
          <div>
            <div className="mb-1 font-medium">{t('idCard.who')}</div>
            {single ? (
              <div>{single.name}</div>
            ) : (
              <div className="flex flex-col gap-2">
                <label className={optionCard(who === 'selected')}>
                  <input type="radio" className={RADIO} checked={who === 'selected'} onChange={() => setWho('selected')} />
                  {t('idCard.whoSelected', { count: selectedIds.length })}
                </label>
                <label className={optionCard(who === 'filtered')}>
                  <input type="radio" className={RADIO} checked={who === 'filtered'} onChange={() => setWho('filtered')} />
                  {t('idCard.whoFiltered')}
                </label>
              </div>
            )}
          </div>

          <div>
            <div className="mb-1 font-medium">{t('idCard.language')}</div>
            <div className="flex gap-2">
              <button type="button" className={tabPill(lang === 'bn')} onClick={() => setLang('bn')}><TabLabel>{t('idCard.bangla')}</TabLabel></button>
              <button type="button" className={tabPill(lang === 'en')} onClick={() => setLang('en')}><TabLabel>{t('idCard.english')}</TabLabel></button>
            </div>
          </div>

          <div>
            <div className="mb-1 font-medium">{t('idCard.layout')}</div>
            <div className="flex flex-col gap-2">
              {layouts.map(([value, label, hint]) => (
                <label key={value} className={`${optionCard(layout === value)} items-start`}>
                  <input type="radio" className={`${RADIO} mt-0.5`} checked={layout === value} onChange={() => setLayout(value)} />
                  <span>
                    <span className="font-medium">{label}</span>
                    <span className="block text-xs text-gray-500">{hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div>
            {/* The app's own date field: Bangla digits, month names and calendar while the screen is Bangla
                (the browser's date box always shows the computer's language). The card still gets 'yyyy-mm-dd'. */}
            <div className="w-48">
              <InputDatePicker
                id="id_card_issue_date"
                label={t('idCard.issueDate')}
                selectedDate={isoToDate(issueDate)}
                setSelectedDate={(date) => setIssueDate(date ? dateToIso(date) : todayIso())}
                setCurrentDate={() => undefined}
              />
            </div>
          </div>

          {missingSetup ? <p className="text-xs text-amber-600">{t('hrmIdCardDlg.setupHint')}</p> : null}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <ButtonLoading onClick={onClose} label={t('idCard.close')} icon={<FiX className="mr-2" />} />
          <ButtonLoading
            onClick={start}
            buttonLoading={busy}
            disabled={busy}
            label={t('idCard.print')}
            icon={<FiPrinter className="mr-2" />}
            variant="primary"
          />
        </div>
      </div>

      <div className="hidden">
        <EmployeeIdCardsPrint
          ref={printRef}
          rows={rows}
          lang={lang}
          layout={layout}
          issueDate={issueDate}
          settings={settings}
          assetUrl={(path) => resolveAssetUrl(path || '', env)}
        />
      </div>
    </div>
  );
};

export default EmployeeIdCardDialog;
