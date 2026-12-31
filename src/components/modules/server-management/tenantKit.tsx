import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiDownload, FiMessageCircle, FiPhone, FiRefreshCw, FiSearch } from 'react-icons/fi';
import type { IconType } from 'react-icons';

import { TABLE_HEAD } from '../../../theme/surfaceStyles';
import { buttonClass, iconButtonQuiet } from '../../../theme/buttonStyles';
import { fieldClass } from '../../../theme/fieldStyles';
import { Button } from '../../../pages/UiElements/CustomButtons';
import { Input, Select } from '../../utils/fields/FormControls';
import Pagination from '../../utils/utils-functions/Pagination';
import InputDatePicker from '../../utils/fields/DatePicker';
import CallLink from '../../utils/components/CallLink';
import httpService from '../../services/httpService';
import { API_ADMIN_TENANT_ACTIVITY_URL } from '../../services/apiRoutes';

/** What User Activity and Billing share: the data, the cells and the table. */

export type Row = Record<string, any>;
/** Heading, cell, and the plain value an Excel download gets (absent = not downloaded). */
export type Column = [string, (row: Row) => React.ReactNode, ((row: Row) => unknown)?];
/** date: the row field a From/To search looks at; a tab without one ignores the dates. */
export type Tab = { name: string; icon: IconType; rows: Row[]; columns: Column[]; note?: string; date?: string };
/** From/To as YYYY-MM-DD, empty = open. */
export type Dates = { from: string; to: string; onChange: (from: string, to: string) => void };
export type Card = [string, number, IconType, string, string];

/** from/to reach the server's sign-in logs, which otherwise hold only the latest. */
export const useTenantActivity = (from = '', to = '') => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams(Object.entries({ from, to }).filter(([, v]) => v)).toString();
      const response = await httpService.get(query ? `${API_ADMIN_TENANT_ACTIVITY_URL}?${query}` : API_ADMIN_TENANT_ACTIVITY_URL);
      setData(response?.data?.data?.data ?? null);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not load activity.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [from, to]);

  return { data, loading, load };
};

const parse = (value: string) => new Date(value.replace(' ', 'T'));
export const when = (value?: string | null) => (value ? parse(value).toLocaleString('en-GB') : '-');

/** "5 min ago" beside the exact time: how long ago is what the eye looks for. */
const ago = (value?: string | null) => {
  if (!value) return '';
  const min = Math.max(0, Math.round((Date.now() - parse(value).getTime()) / 60000));
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 1440) return `${Math.floor(min / 60)} h ago`;
  return `${Math.floor(min / 1440)} d ago`;
};

const HUES = [
  'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300',
  'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
  'bg-cyan-100 text-cyan-800 dark:bg-cyan-500/20 dark:text-cyan-300',
  'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/20 dark:text-fuchsia-300',
];

/** The same name always gets the same colour. */
export const hue = (text: string) => HUES[[...String(text)].reduce((n, c) => n + c.charCodeAt(0), 0) % HUES.length];

export const TONE = {
  good: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  warn: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  bad: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
  info: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300',
};

export const Pill = ({ text, tone }: { text: string; tone: string }) => (
  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${tone}`}>{text}</span>
);

export const Badge = ({ text }: { text: string }) => <Pill text={String(text).toUpperCase()} tone={hue(text)} />;

export const Person = ({ name, sub, live }: { name: string; sub?: string; live?: boolean }) => (
  <div className="flex items-center gap-3">
    <span className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold uppercase ${hue(name)}`}>
      {String(name).trim().slice(0, 2)}
      {live ? (
        <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-[rgb(var(--c-surface))] bg-emerald-500" />
      ) : null}
    </span>
    <span>
      <span className="block font-semibold">{name}</span>
      {sub ? <span className="block text-xs text-slate-500 dark:text-slate-400">{sub}</span> : null}
    </span>
  </div>
);

export const Seen = ({ value }: { value?: string | null }) => (
  <div>
    <span className="block font-medium">{ago(value) || '-'}</span>
    {value ? <span className="block text-xs text-slate-500 dark:text-slate-400">{when(value)}</span> : null}
  </div>
);

export const Count = ({ value, tone }: { value: number; tone: string }) => (
  <span className={`inline-block min-w-8 rounded-full px-2 py-0.5 text-center text-sm font-bold ${value ? tone : 'text-slate-400'}`}>
    {value}
  </span>
);

/** Call and WhatsApp. A Bangladeshi number written 01... needs 88 in front for WhatsApp. */
export const Contact = ({ phone }: { phone?: string | null }) => {
  const digits = String(phone ?? '').replace(/\D/g, '');
  if (!digits) return <span className="text-slate-400">-</span>;
  return (
    <div className="flex gap-1">
      <CallLink phone={String(phone)} title={`Call ${phone}`} className={iconButtonQuiet('edit', 'rounded')}>
        <FiPhone />
      </CallLink>
      <a
        href={`https://wa.me/${digits.startsWith('0') ? `88${digits}` : digits}`}
        target="_blank"
        rel="noreferrer"
        title={`WhatsApp ${phone}`}
        className={iconButtonQuiet('success', 'rounded')}
      >
        <FiMessageCircle />
      </a>
    </div>
  );
};

/** CSV that Excel opens with Bangla intact. */
const download = (name: string, columns: Column[], rows: Row[]) => {
  const wanted = columns.filter((c) => c[2]);
  const cell = (value: unknown) => {
    let text = String(value ?? '');
    // A company name beginning with = would run as a formula in Excel.
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  const lines = [wanted.map((c) => cell(c[0])), ...rows.map((r) => wanted.map((c) => cell(c[2]!(r))))];
  const blob = new Blob(['﻿' + lines.map((l) => l.join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${name.toLowerCase().replace(/\s+/g, '-')}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
};

/** YYYY-MM-DD in local time, both ways: toISOString would shift a day east of UTC. */
const asDate = (text: string) => (text ? new Date(`${text}T00:00:00`) : null);
const asText = (date: Date | null) => (date ? date.toLocaleDateString('en-CA') : '');

type BoardProps = { tabs: Tab[]; cards: Card[]; ready: boolean; loading: boolean; onRefresh: () => void; dates?: Dates };

/** Cards, tabs, search, table, pages. A card opens its tab. */
export const Board = ({ tabs, cards, ready, loading, onRefresh, dates }: BoardProps) => {
  const { t } = useTranslation();
  const [name, setName] = useState(tabs[0].name);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);

  const tab = tabs.find((t) => t.name === name) ?? tabs[0];
  const needle = search.trim().toLowerCase();
  const dated = Boolean(dates && tab.date);
  const day = (r: Row) => String(r[tab.date!] ?? '').slice(0, 10);
  const inDates = (r: Row) => !dated || ((!dates!.from || day(r) >= dates!.from) && (!dates!.to || (day(r) !== '' && day(r) <= dates!.to)));
  const rows = tab.rows.filter((r) => inDates(r) && (!needle || Object.values(r).join(' ').toLowerCase().includes(needle)));
  const totalPages = Math.max(1, Math.ceil(rows.length / perPage));
  const current = Math.min(page, totalPages);
  const first = (current - 1) * perPage;

  useEffect(() => {
    setPage(1);
  }, [name, needle, perPage, dates?.from, dates?.to]);

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        {cards.map(([label, value, Icon, gradient, target]) => (
          <button
            key={label}
            type="button"
            onClick={() => setName(target)}
            className={`flex items-center justify-between rounded-lg bg-linear-to-br p-4 text-left text-white shadow-default transition-transform hover:-translate-y-0.5 ${gradient}`}
          >
            <span>
              <span className="block text-3xl font-bold">{ready ? value : '…'}</span>
              <span className="block text-sm opacity-90">{label}</span>
            </span>
            <Icon className="text-4xl opacity-50" />
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-lg border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-default">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] px-4 py-3 xl:justify-start xl:gap-1">
          {/* Narrow: the tabs stretch to fill each line, never a scrollbar.
              Wide: the box dissolves, so the tools sit beside the last line of tabs
              instead of dropping below a full-width box. */}
          <div className="flex w-full flex-wrap gap-1 xl:contents">
            {tabs.map(({ name: one, icon: Icon }) => (
              <Button
                key={one}
                type="button"
                onClick={() => setName(one)}
                aria-pressed={tab.name === one}
                className={buttonClass(tab.name === one ? 'default' : 'outline', 'grow gap-1.5 whitespace-nowrap px-3 text-sm xl:grow-0')}
              >
                <Icon /> {one}
              </Button>
            ))}
          </div>
          <div className="flex w-full flex-wrap gap-2 xl:ml-auto xl:w-auto">
            {dated ? (
              <>
                <div className="w-full sm:w-40">
                  <InputDatePicker
                    id="activity_from"
                    selectedDate={asDate(dates!.from)}
                    setSelectedDate={(d) => dates!.onChange(asText(d), dates!.to)}
                    setCurrentDate={() => undefined}
                    onRange={(f, to) => dates!.onChange(asText(f), asText(to))}
                    placeholder={t('userActivity.dateFrom')}
                    className="w-full text-sm"
                  />
                </div>
                <div className="w-full sm:w-40">
                  <InputDatePicker
                    id="activity_to"
                    selectedDate={asDate(dates!.to)}
                    setSelectedDate={(d) => dates!.onChange(dates!.from, asText(d))}
                    setCurrentDate={() => undefined}
                    minDate={asDate(dates!.from)}
                    placeholder={t('userActivity.dateTo')}
                    className="w-full text-sm"
                  />
                </div>
              </>
            ) : null}
            <div className="relative min-w-0 flex-1 xl:flex-none">
              <FiSearch className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search"
                className={fieldClass(undefined, 'w-full pl-8! text-sm xl:w-52')}
              />
            </div>
            {dated && (dates!.from || dates!.to) ? (
              <Button type="button" onClick={() => dates!.onChange('', '')} className={buttonClass('outline', 'px-3 text-sm')}>
                {t('userActivity.clearDates')}
              </Button>
            ) : null}
            <Button
              type="button"
              onClick={() => download(tab.name, tab.columns, rows)}
              disabled={!rows.length}
              className={buttonClass('outline', 'gap-1.5 px-3 text-sm')}
              title="Download for Excel"
            >
              <FiDownload /> Excel
            </Button>
            <Button type="button" onClick={onRefresh} className={buttonClass('outline', 'w-8 shrink-0')} aria-label="Refresh">
              <FiRefreshCw className={loading ? 'animate-spin' : ''} />
            </Button>
          </div>
        </div>

        {tab.note && ready ? <p className="px-4 pt-3 text-xs text-slate-500">{tab.note}</p> : null}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead className={`${TABLE_HEAD} text-xs font-bold uppercase`}>
              <tr>
                <th className="w-14 px-4 py-3 text-center">#</th>
                {tab.columns.map(([head]) => (
                  <th key={head} className="px-4 py-3 text-left">{head}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-strokedark">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={tab.columns.length + 1} className="px-4 py-10 text-center text-slate-500">
                    {loading ? 'Loading...' : 'Nothing to show.'}
                  </td>
                </tr>
              ) : (
                rows.slice(first, first + perPage).map((row, index) => (
                  <tr key={index} className="transition-colors hover:bg-[rgb(var(--c-page))]">
                    <td className="px-4 py-2 text-center text-slate-500">{first + index + 1}</td>
                    {tab.columns.map(([head, cell]) => (
                      <td key={head} className="px-4 py-2">{cell(row)}</td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {rows.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[rgb(var(--c-border))] px-4 py-3 text-sm">
            <div className="flex items-center gap-2 text-slate-500">
              <Select
                value={perPage}
                onChange={(e) => setPerPage(Number(e.target.value))}
                className={fieldClass(undefined, 'w-20 text-sm')}
                aria-label="Rows per page"
              >
                {[10, 20, 50, 100].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </Select>
              {first + 1}-{Math.min(first + perPage, rows.length)} of {rows.length}
            </div>
            {totalPages > 1 ? (
              <Pagination currentPage={current} totalPages={totalPages} handlePageChange={(next: number) => setPage(next)} />
            ) : null}
          </div>
        ) : null}
      </div>
    </>
  );
};
