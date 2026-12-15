export type HistPoint = { t: number; disk: number | null; mem_avail: number | null; swap: number | null; load100: number | null; load5_100: number | null; load15_100: number | null; cpu: number | null };
export type Key = 'disk' | 'mem_avail' | 'swap' | 'load100' | 'load5_100' | 'load15_100' | 'cpu';

export type Pt = { t: number; v: number | null };

// Values for one chart; memory used = 100 - available, load = load100 / 100.
export const series = (points: HistPoint[], key: Key): Pt[] =>
  points.map((p) => {
    const raw = p[key];
    if (raw === null || raw === undefined || !Number.isFinite(Number(raw))) return { t: p.t, v: null };
    const n = Number(raw);
    return { t: p.t, v: key === 'mem_avail' ? 100 - n : key.startsWith('load') ? n / 100 : n };
  });

export const stats = (pts: Pt[]) => {
  const vals = pts.filter((p) => p.v !== null).map((p) => p.v as number);
  if (!vals.length) return null;
  return {
    min: Math.min(...vals),
    max: Math.max(...vals),
    avg: vals.reduce((a, b) => a + b, 0) / vals.length,
    latest: vals[vals.length - 1],
  };
};

// Y axis top: 100 for percent charts, otherwise data/threshold headroom.
export const yTop = (percent: boolean, max: number, threshold: number) =>
  percent ? 100 : Math.max(Math.ceil(Math.max(max, threshold) * 1.2 * 2) / 2, 1);

export const scale = (t: number, t0: number, t1: number, x0: number, x1: number) =>
  t1 === t0 ? x0 : x0 + ((t - t0) / (t1 - t0)) * (x1 - x0);

// Runs of consecutive non-null points; a null breaks the line.
export const segments = (pts: Pt[]): Pt[][] => {
  const out: Pt[][] = [];
  let cur: Pt[] = [];
  pts.forEach((p) => {
    if (p.v === null) {
      if (cur.length) out.push(cur);
      cur = [];
    } else cur.push(p);
  });
  if (cur.length) out.push(cur);
  return out;
};

// Nearest point (by time) that has a value, or -1.
export const nearest = (pts: Pt[], t: number) => {
  let best = -1;
  let bestD = Infinity;
  pts.forEach((p, i) => {
    if (p.v === null) return;
    const d = Math.abs(p.t - t);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
};

export const levelOf = (v: number | null, threshold: number): 'ok' | 'warn' | 'bad' | 'unknown' =>
  v === null ? 'unknown' : v >= threshold ? 'bad' : v >= threshold * 0.8 ? 'warn' : 'ok';
