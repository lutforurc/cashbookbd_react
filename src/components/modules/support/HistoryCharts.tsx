import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';

import { HistPoint, Key, Pt, levelOf, nearest, scale, segments, series, stats, yTop } from './historyMath';

const W = 600;
const H = 190;
const L = 40;
const R = 10;
const T = 10;
const B = 24;
const COLOR = { ok: '#10b981', warn: '#f59e0b', bad: '#f43f5e', unknown: '#94a3b8' };

type Line = { key: Key; label: string; color?: string; marker: 'circle' | 'square' | 'triangle' };

const Marker = ({ shape, x, y, color }: { shape: Line['marker']; x: number; y: number; color: string }) =>
  shape === 'square' ? (
    <rect x={x - 2.5} y={y - 2.5} width={5} height={5} fill={color} />
  ) : shape === 'triangle' ? (
    <polygon points={`${x},${y - 3.5} ${x + 3.5},${y + 2.5} ${x - 3.5},${y + 2.5}`} fill={color} />
  ) : (
    <circle cx={x} cy={y} r={2.5} fill={color} />
  );

const Chart = ({
  title,
  points,
  lines,
  percent,
  threshold,
  days,
}: {
  title: string;
  points: HistPoint[];
  lines: Line[];
  percent: boolean;
  threshold?: number;
  days: number;
}) => {
  const { t } = useTranslation();
  const [hover, setHover] = useState(-1);
  const data = lines.map((l) => ({ ...l, pts: series(points, l.key) }));
  const first = data[0];
  const st = stats(first.pts);
  const allMax = Math.max(...data.map((d) => stats(d.pts)?.max ?? 0));
  const top = yTop(percent, allMax, threshold ?? 0);
  const t0 = points[0].t;
  const t1 = points[points.length - 1].t;
  const x = (tt: number) => scale(tt, t0, t1, L, W - R);
  const y = (v: number) => T + (1 - Math.min(v, top) / top) * (H - T - B);
  const fmt = (v: number) => (percent ? `${v.toFixed(1)}%` : v.toFixed(2));
  const status = threshold !== undefined ? levelOf(st ? st.latest : null, threshold) : 'ok';
  const single = data.length === 1;
  const colorOf = (d: (typeof data)[number]) => d.color || (single ? (threshold !== undefined ? COLOR[status] : '#0ea5e9') : '#64748b');
  const fmtTime = (tt: number) => dayjs.unix(tt).format(days <= 3 ? 'HH:mm' : 'D MMM HH:mm');
  const yTicks = percent ? [0, 25, 50, 75, 100] : [0, 1, 2, 3, 4].map((i) => (top * i) / 4);
  const xTicks = [0, 1, 2, 3, 4].map((i) => t0 + ((t1 - t0) * i) / 4);
  const dense = points.length > 120; // ponytail: markers hidden past 120 points, line alone stays readable

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const tt = t0 + ((Math.min(Math.max(px, L), W - R) - L) / (W - R - L)) * (t1 - t0);
    setHover(nearest(points.map((p) => ({ t: p.t, v: 1 })), tt));
  };

  const aria = st
    ? t('serverHealth.ariaSummary', { title, latest: fmt(st.latest), min: fmt(st.min), max: fmt(st.max) })
    : `${title}: ${t('serverHealth.noData')}`;
  const hp = hover >= 0 ? points[hover] : null;

  return (
    <div className="min-w-0 rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] px-3 py-3 text-sm">
        <span className="font-bold">{title}</span>
        <span className="text-xs tabular-nums">
          {st ? `${t('serverHealth.latest')}: ${fmt(st.latest)}` : t('serverHealth.noData')}
        </span>
      </div>
      <div className="relative px-2 pt-2">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={aria}
          className="block h-auto w-full touch-pan-y select-none"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(-1)}
        >
          {yTicks.map((v) => (
            <g key={v}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="currentColor" strokeOpacity={0.12} />
              <text x={L - 5} y={y(v) + 3} textAnchor="end" fontSize={10} fill="currentColor" fillOpacity={0.65}>
                {percent ? `${v}%` : v % 1 ? v.toFixed(1) : v}
              </text>
            </g>
          ))}
          {threshold !== undefined && threshold <= top ? (
            <g>
              <line x1={L} x2={W - R} y1={y(threshold)} y2={y(threshold)} stroke={COLOR.bad} strokeDasharray="5 4" strokeOpacity={0.8} />
              <text x={W - R - 2} y={y(threshold) - 3} textAnchor="end" fontSize={10} fill={COLOR.bad}>
                {t('serverHealth.threshold', { value: percent ? `${threshold}%` : threshold })}
              </text>
            </g>
          ) : null}
          {xTicks.map((tt, i) => (
            <text
              key={tt}
              x={x(tt)}
              y={H - 6}
              textAnchor={i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}
              fontSize={10}
              fill="currentColor"
              fillOpacity={0.65}
            >
              {fmtTime(tt)}
            </text>
          ))}
          {data.map((d) => {
            const c = colorOf(d);
            return (
              <g key={d.key}>
                {segments(d.pts).map((seg, i) =>
                  seg.length > 1 ? (
                    <polyline
                      key={i}
                      fill="none"
                      stroke={c}
                      strokeWidth={1.8}
                      strokeLinejoin="round"
                      points={seg.map((p) => `${x(p.t).toFixed(1)},${y(p.v as number).toFixed(1)}`).join(' ')}
                    />
                  ) : null,
                )}
                {(dense ? d.pts.filter((p, i) => hover === i) : d.pts).map((p: Pt) =>
                  p.v === null ? null : <Marker key={p.t} shape={d.marker} x={x(p.t)} y={y(p.v)} color={c} />,
                )}
                {dense
                  ? segments(d.pts)
                      .filter((s) => s.length === 1)
                      .map((s) => <Marker key={s[0].t} shape={d.marker} x={x(s[0].t)} y={y(s[0].v as number)} color={c} />)
                  : null}
              </g>
            );
          })}
          {hp ? <line x1={x(hp.t)} x2={x(hp.t)} y1={T} y2={H - B} stroke="currentColor" strokeOpacity={0.35} /> : null}
        </svg>
        {hp ? (
          <div
            className="pointer-events-none absolute top-2 z-10 rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-2 py-1 text-xs shadow-default"
            style={{ left: `${(x(hp.t) / W) * 100}%`, transform: `translateX(${x(hp.t) > W / 2 ? '-105%' : '5%'})` }}
          >
            <div className="font-bold">{dayjs.unix(hp.t).format('D MMM YYYY HH:mm')}</div>
            {data.map((d) => {
              const v = d.pts[hover]?.v ?? null;
              return (
                <div key={d.key} className="tabular-nums">
                  {single ? '' : `${d.label}: `}
                  {v === null ? t('serverHealth.noData') : fmt(v)}
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
      {!single ? (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-3 pb-2 text-xs">
          {data.map((d) => (
            <span key={d.key} className="flex items-center gap-1.5">
              <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden="true">
                <Marker shape={d.marker} x={6} y={6} color={colorOf(d)} />
              </svg>
              {d.label}
            </span>
          ))}
        </div>
      ) : null}
      {st ? (
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-[rgb(var(--c-border))] px-3 py-2 text-xs tabular-nums text-slate-500 dark:text-slate-400">
          <span>{t('serverHealth.min')}: {fmt(st.min)}</span>
          <span>{t('serverHealth.max')}: {fmt(st.max)}</span>
          <span>{t('serverHealth.avg')}: {fmt(st.avg)}</span>
        </div>
      ) : null}
    </div>
  );
};

const HistoryCharts = ({ history, days }: { history: any; days: number }) => {
  const { t } = useTranslation();
  const points: HistPoint[] = Array.isArray(history?.points) ? history.points : [];
  if (!history?.available || points.length < 2) {
    return (
      <div className="rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] px-3 py-4 text-sm text-slate-500 dark:text-slate-400">
        {history?.note ? <div>{history.note}</div> : null}
        <div>{t('serverHealth.emptyBody')}</div>
      </div>
    );
  }
  const common = { points, days };
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      <Chart {...common} title={t('serverHealth.chartCpu')} percent lines={[{ key: 'cpu', label: '', marker: 'circle' }]} />
      <Chart {...common} title={t('serverHealth.chartMemory')} percent threshold={90} lines={[{ key: 'mem_avail', label: '', marker: 'circle' }]} />
      <Chart {...common} title={t('serverHealth.chartSwap')} percent threshold={70} lines={[{ key: 'swap', label: '', marker: 'circle' }]} />
      <Chart {...common} title={t('serverHealth.chartDisk')} percent threshold={85} lines={[{ key: 'disk', label: '', marker: 'circle' }]} />
      <Chart
        {...common}
        title={t('serverHealth.chartLoad')}
        percent={false}
        threshold={2}
        lines={[
          { key: 'load100', label: t('serverHealth.load1'), color: '#0ea5e9', marker: 'circle' },
          { key: 'load5_100', label: t('serverHealth.load5'), color: '#8b5cf6', marker: 'square' },
          { key: 'load15_100', label: t('serverHealth.load15'), color: '#f97316', marker: 'triangle' },
        ]}
      />
    </div>
  );
};

export default HistoryCharts;
