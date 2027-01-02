import React from 'react';
import { useTranslation } from 'react-i18next';

import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';

/**
 * The month's room chart: a row per night, a column per room, a 1 where the
 * room was let -- the sheet the desk used to keep by hand (owner, 2 Jan 2027).
 * Under each room its nights, use %, rent and beds; beside each night the
 * rooms let and the use %. The server counts; nothing here re-derives it.
 */

export type RoomChartRoom = {
  id: number;
  code: string;
  ac: boolean;
  rent: number;
  beds: number;
  nights: number;
  use: number;
};

export type RoomChartData = {
  month: string;
  days: number;
  branch?: { name?: string | null; address?: string | null; phone?: string | null } | null;
  rooms: RoomChartRoom[];
  nights: { date: string; day: number; rooms: number[]; total: number; use: number }[];
  totals: {
    rooms: number;
    ac_rooms: number;
    non_ac_rooms: number;
    ac_booked: number;
    non_ac_booked: number;
    booked: number;
    use: number;
    rent: number;
    beds: number;
  };
};

/** "2027-02" -> "February 2027", in the reader's language. */
export const monthName = (month: string, locale: string) => {
  const [y, m] = month.split('-').map(Number);
  if (!y || !m) return month;
  return new Date(y, m - 1, 1).toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-GB', {
    month: 'long',
    year: 'numeric',
  });
};

/** A nought is a dash on this chart, as on the paper it replaces. */
const dash = (n: number | null | undefined) => (n ? n : '-');

/** The counts above the grid: AC and Non AC, rooms and nights let. */
export const RoomChartSummary = ({ data, className = '' }: { data: RoomChartData; className?: string }) => {
  const { t } = useTranslation();
  const x = data.totals;
  return (
    <div className={`flex flex-wrap gap-x-6 gap-y-1 ${className}`}>
      <span>{t('hotelUi.roomChart.acRooms', { n: x.ac_rooms })}</span>
      <span>{t('hotelUi.roomChart.nonAcRooms', { n: x.non_ac_rooms })}</span>
      <span>{t('hotelUi.roomChart.acBooked', { n: x.ac_booked })}</span>
      <span>{t('hotelUi.roomChart.nonAcBooked', { n: x.non_ac_booked })}</span>
    </div>
  );
};

/**
 * The grid itself, for the screen and the paper alike, so the two cannot
 * disagree. `cell` is the border and padding class of every cell.
 */
export const RoomChartGrid = ({
  data,
  cell,
  head,
  foot,
  nonAc,
}: {
  data: RoomChartData;
  cell: string;
  head: string;
  foot: string;
  nonAc: string;
}) => {
  const { t } = useTranslation();
  const rooms = data.rooms ?? [];
  const x = data.totals;
  const footRows: { label: string; value: (r: RoomChartRoom) => React.ReactNode; total: React.ReactNode; end: React.ReactNode }[] = [
    { label: t('hotelUi.roomChart.total'), value: (r) => dash(r.nights), total: dash(x.booked), end: x.use ? `${x.use}%` : '-' },
    { label: t('hotelUi.roomChart.use'), value: (r) => dash(r.use), total: '', end: '' },
    { label: t('hotelUi.roomChart.rent'), value: (r) => thousandSeparator(r.rent, 0), total: thousandSeparator(x.rent, 0), end: '' },
    { label: t('hotelUi.roomChart.bed'), value: (r) => dash(r.beds), total: dash(x.beds), end: '' },
  ];

  return (
    <table className="w-full border-collapse text-center">
      <thead>
        <tr className={head}>
          <th className={cell}>{t('hotelUi.roomChart.day')}</th>
          {rooms.map((r) => (
            <th key={r.id} className={`${cell} ${r.ac ? '' : nonAc}`} title={r.ac ? 'AC' : 'Non AC'}>
              {r.code}
            </th>
          ))}
          <th className={cell}>{t('hotelUi.roomChart.total')}</th>
          <th className={cell}>{t('hotelUi.roomChart.usePct')}</th>
        </tr>
        <tr className={head}>
          <th className={cell} />
          {rooms.map((r) => (
            <th key={r.id} className={`${cell} text-[0.75em] font-normal ${r.ac ? '' : nonAc}`}>
              {r.ac ? 'AC' : t('hotelUi.roomChart.nonAcShort')}
            </th>
          ))}
          <th className={cell} />
          <th className={cell} />
        </tr>
      </thead>
      <tbody>
        {(data.nights ?? []).map((n) => {
          const taken = new Set(n.rooms);
          return (
            <tr key={n.date}>
              <td className={`${cell} font-semibold`}>{n.day}</td>
              {rooms.map((r) => (
                <td key={r.id} className={`${cell} ${r.ac ? '' : nonAc}`}>
                  {taken.has(r.id) ? '1' : ''}
                </td>
              ))}
              <td className={`${cell} font-semibold`}>{dash(n.total)}</td>
              <td className={cell}>{dash(n.use)}</td>
            </tr>
          );
        })}
      </tbody>
      <tfoot>
        {footRows.map((f) => (
          <tr key={f.label} className={foot}>
            <td className={`${cell} font-semibold`}>{f.label}</td>
            {rooms.map((r) => (
              <td key={r.id} className={`${cell} ${r.ac ? '' : nonAc}`}>
                {f.value(r)}
              </td>
            ))}
            <td className={`${cell} font-semibold`}>{f.total}</td>
            <td className={`${cell} font-semibold`}>{f.end}</td>
          </tr>
        ))}
      </tfoot>
    </table>
  );
};

type Props = { data: RoomChartData | null; fontSize?: number };

const RoomChartPrint = React.forwardRef<HTMLDivElement, Props>(({ data, fontSize = 8 }, ref) => {
  const { t, i18n } = useTranslation();

  return (
    <div ref={ref} className="print-root text-gray-900" style={{ fontSize }}>
      <PrintStyles orientation="landscape" narrowMargins />
      {data ? (
        <div className="print-page">
          {/* The report's branch, not the reader's -- see RegisterPrint. */}
          <PadPrinting branch={data.branch ?? undefined} />

          <div className="mb-2 text-center">
            <h1 className="text-base font-bold">{t('hotelUi.roomChart.heading')}</h1>
            <div className="text-xs">
              <span className="font-semibold">{t('hotelUi.roomChart.month')}:</span> {monthName(data.month, i18n.language)}
            </div>
          </div>

          <RoomChartSummary data={data} className="mb-2 justify-center text-xs" />

          <RoomChartGrid
            data={data}
            cell="border border-gray-500 px-[2px] py-0 leading-tight"
            head="bg-gray-100"
            foot="bg-gray-50"
            nonAc="bg-gray-100"
          />

          <PrintFooter />
        </div>
      ) : null}
    </div>
  );
});

RoomChartPrint.displayName = 'RoomChartPrint';

export default RoomChartPrint;
