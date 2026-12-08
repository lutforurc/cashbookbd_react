'use client';

import { useRef } from 'react';
import { useT } from '@/i18n';
import type { FieldDef, MediaItem } from '@/lib/site-types';
import MediaPicker from './MediaPicker';

/**
 * Draws one field of the section schema. The schema comes from the server
 * (SectionRegistry), so adding a field there makes it appear here with no code
 * change -- the same promise the Blade editor made.
 */
export type FieldCtx = { media: MediaItem[]; iconOptions: Record<string, string> };

type Value = unknown;

export function FieldEditor({
  field,
  value,
  onChange,
  ctx,
}: {
  field: FieldDef;
  value: Value;
  onChange: (next: Value) => void;
  ctx: FieldCtx;
}) {
  const { t } = useT();

  switch (field.type) {
    case 'group': {
      const group = (value ?? {}) as Record<string, Value>;
      // The shared Style group every section carries: folded away until wanted,
      // and its picture only asked for when the background is a picture.
      const isDesign = field.key === 'design';
      const body = (field.fields ?? [])
        .filter((sub) => !(isDesign && sub.key === 'background_image' && group.background !== 'image'))
        .map((sub) => (
          <div key={sub.key} style={{ marginBottom: 10 }}>
            <FieldEditor
              field={sub}
              value={group[sub.key]}
              onChange={(next) => onChange({ ...group, [sub.key]: next })}
              ctx={ctx}
            />
          </div>
        ));
      if (isDesign) {
        return (
          <details className="b-card" style={{ padding: 12 }} data-testid="field-design">
            <summary className="b-label" style={{ cursor: 'pointer' }}>{t(field.label)}</summary>
            <div style={{ marginTop: 10 }}>{body}</div>
          </details>
        );
      }
      return (
        <fieldset className="b-card" style={{ padding: 12 }}>
          <legend className="b-label">{t(field.label)}</legend>
          {body}
        </fieldset>
      );
    }

    case 'repeater': {
      const rows = (Array.isArray(value) ? value : []) as Record<string, Value>[];
      const blank = () => {
        const out: Record<string, Value> = {};
        for (const sub of field.fields ?? []) out[sub.key] = sub.type === 'bool' ? false : sub.default ?? '';
        return out;
      };
      return (
        <div className="b-card" style={{ padding: 12 }}>
          <div className="b-label">{t(field.label)}</div>
          {rows.map((row, index) => (
            <div className="b-repeater-row" key={index}>
              <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                <span className="b-pill">#{index + 1}</span>
                <span className="spacer" style={{ marginLeft: 'auto' }} />
                <button type="button" className="b-btn" disabled={index === 0}
                        onClick={() => onChange(swap(rows, index, index - 1))}>↑</button>
                <button type="button" className="b-btn" disabled={index === rows.length - 1}
                        onClick={() => onChange(swap(rows, index, index + 1))}>↓</button>
                <button type="button" className="b-btn b-btn--danger"
                        onClick={() => onChange(rows.filter((_, i) => i !== index))}>{t('Remove')}</button>
              </div>
              {(field.fields ?? []).map((sub) => (
                <div key={sub.key} style={{ marginBottom: 8 }}>
                  <FieldEditor
                    field={sub}
                    value={row[sub.key]}
                    onChange={(next) => onChange(rows.map((r, i) => (i === index ? { ...r, [sub.key]: next } : r)))}
                    ctx={ctx}
                  />
                </div>
              ))}
            </div>
          ))}
          <button type="button" className="b-btn" onClick={() => onChange([...rows, blank()])}>{t('Add item')}</button>
        </div>
      );
    }

    case 'bool':
      return (
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="checkbox" checked={Boolean(value)} data-testid={`field-${field.key}`}
                 onChange={(e) => onChange(e.target.checked)} />
          <span className="b-label" style={{ margin: 0 }}>{t(field.label)}</span>
        </label>
      );

    case 'select': {
      const options = field.options ?? {};
      return (
        <div>
          <label className="b-label">{t(field.label)}</label>
          <select className="b-select" value={String(value ?? '')} data-testid={`field-${field.key}`}
                  onChange={(e) => onChange(e.target.value)}>
            {Object.entries(options).map(([k, label]) => <option value={k} key={k}>{t(label)}</option>)}
          </select>
        </div>
      );
    }

    case 'number':
      return (
        <div>
          <label className="b-label">{t(field.label)}</label>
          <input className="b-input" type="number" min={field.min} max={field.max} data-testid={`field-${field.key}`}
                 value={value === null || value === undefined ? '' : Number(value)}
                 onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
        </div>
      );

    case 'color':
      return (
        <div>
          <label className="b-label">{t(field.label)}</label>
          <input className="b-input" type="color" value={String(value ?? '#000000')} data-testid={`field-${field.key}`}
                 onChange={(e) => onChange(e.target.value)} />
        </div>
      );

    case 'text':
    case 'paragraphs':
      return <RichTextField field={field} value={value} onChange={onChange} />;

    case 'media':
      return (
        <MediaPicker label={t(field.label)} value={value} media={ctx.media} testId={`field-${field.key}`}
                     onChange={(id) => onChange(id)} />
      );

    default:
      // string, url, video, reference
      return (
        <div>
          <label className="b-label">{t(field.label)}</label>
          <input className="b-input" type="text" value={String(value ?? '')} data-testid={`field-${field.key}`}
                 onChange={(e) => onChange(e.target.value)} />
        </div>
      );
  }
}

/**
 * A textarea with Bold / Italic / Link buttons that wrap the selection in the
 * public site's tiny syntax: **bold**, *italic*, [text](url). What is stored is
 * still plain text; the site renders it escaped (sections/Rich).
 */
function RichTextField({ field, value, onChange }: { field: FieldDef; value: Value; onChange: (next: Value) => void }) {
  const { t } = useT();
  const ref = useRef<HTMLTextAreaElement>(null);
  const text = String(value ?? '');

  const wrap = (before: string, after: string, fallback: string) => {
    const el = ref.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    const picked = text.slice(start, end) || fallback;
    onChange(text.slice(0, start) + before + picked + after + text.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + before.length, start + before.length + picked.length);
    });
  };

  return (
    <div>
      <label className="b-label">{t(field.label)}</label>
      <div style={{ display: 'flex', gap: 4, marginBottom: 4 }} role="toolbar" aria-label={t('Text formatting')}>
        <button type="button" className="b-btn" title={t('Bold')} aria-label={t('Bold')}
                onClick={() => wrap('**', '**', t('bold text'))}><strong>B</strong></button>
        <button type="button" className="b-btn" title={t('Italic')} aria-label={t('Italic')}
                onClick={() => wrap('*', '*', t('italic text'))}><em>I</em></button>
        <button type="button" className="b-btn" title={t('Link')} aria-label={t('Link')}
                onClick={() => wrap('[', '](https://)', t('link text'))}>{t('Link')}</button>
      </div>
      <textarea ref={ref} className="b-textarea" value={text} aria-label={t(field.label)} data-testid={`field-${field.key}`}
                onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function swap<T>(rows: T[], a: number, b: number): T[] {
  const copy = rows.slice();
  const tmp = copy[a];
  copy[a] = copy[b];
  copy[b] = tmp;
  return copy;
}
