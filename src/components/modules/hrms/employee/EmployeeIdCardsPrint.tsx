import React from 'react';
import { QRCode } from 'antd';

import { CARD_LABELS, CardLang, addYears, cardDate, cardDigits, pick, ruleLines } from './idCardLabels';

/**
 * Employee ID cards, CR80 (54 × 86 mm) portrait, front and back.
 *
 * Three ways onto paper:
 *   duplex  A4 portrait, 9 fronts (3 × 3) on one page and the same 9 backs on
 *           the next, each row's columns mirrored, so printed double-sided
 *           (flip on long edge) every back lands behind its own front.
 *   side    A4 landscape, each card's front and back side by side (cut out
 *           and fold on the shared edge): 2 pairs a row, 2 rows = 4 a page.
 *           Portrait would take one pair a row (2 × 108 mm > 194 mm).
 *   pvc     a card printer: one 54 × 86 mm page per side, front then back.
 *
 * Sized in millimetres throughout: a card that comes out a different size on a
 * different screen does not fit the holder.
 */

export type CardLayout = 'duplex' | 'side' | 'pvc';

export type IdCardSettings = {
  validity_years?: number | string;
  rules_bn?: string;
  rules_en?: string;
  signature_path?: string | null;
  company?: { name?: string; name_local?: string; logo_path?: string | null; address?: string; address_local?: string };
  branch?: { name?: string; name_local?: string; address?: string; address_local?: string; phone?: string; email?: string };
};

type Props = {
  rows: any[];
  lang: CardLang;
  layout: CardLayout;
  /** yyyy-mm-dd */
  issueDate: string;
  settings: IdCardSettings | null;
  /** Relative upload path to a URL the browser can load. */
  assetUrl: (path?: string | null) => string;
};

// A photo, logo or signature whose file is gone prints as blank space, not a broken-image icon.
const hideBroken = (e: React.SyntheticEvent<HTMLImageElement>) => {
  e.currentTarget.style.visibility = 'hidden';
};

const BLUE = '#1d4ed8';

const STYLES = (layout: CardLayout) => `
  @page { ${layout === 'pvc' ? 'size: 54mm 86mm;' : layout === 'side' ? 'size: A4 landscape;' : 'size: A4 portrait;'} margin: 0; }
  html, body { margin: 0 !important; padding: 0 !important; }
  .idc-root, .idc-root * { box-sizing: border-box; }
  .idc-root {
    font-family: NikoshBAN, 'Noto Sans Bengali', Arial, sans-serif;
    color: #111;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  /* NikoshBAN draws ASCII digits as Bangla ones: an English card must not use it. */
  .idc-root.idc-en { font-family: Arial, Helvetica, sans-serif; }
  .idc-page { overflow: hidden; break-after: page; page-break-after: always; }
  .idc-page:last-child { break-after: auto; page-break-after: auto; }
  .idc-page-a4 { width: 210mm; height: 296mm; padding-top: 15mm; }
  .idc-page-a4l { width: 297mm; height: 209mm; padding-top: 14mm; }
  .idc-page-pvc { width: 54mm; height: 86mm; }
  .idc-grid { display: grid; margin: 0 auto; }
  .idc-grid-duplex { grid-template-columns: repeat(3, 54mm); grid-auto-rows: 86mm; gap: 4mm; width: 170mm; }
  .idc-grid-side { grid-template-columns: repeat(2, 108mm); grid-auto-rows: 86mm; gap: 8mm; width: 224mm; }
  .idc-pair { display: flex; }
  /* Cut guide round each card on A4; a card printer needs none. */
  .idc-cut { outline: 0.2mm dashed #aaa; }

  .idc-card {
    width: 54mm; height: 86mm; padding: 1.2mm;
    background: #fff; overflow: hidden;
    break-inside: avoid; page-break-inside: avoid;
  }
  .idc-frame {
    height: 100%; border: 0.8mm double ${BLUE};
    padding: 1.2mm 1.3mm; display: flex; flex-direction: column; overflow: hidden;
  }
  .idc-head { display: flex; align-items: center; justify-content: center; gap: 1.2mm; min-height: 8mm; }
  .idc-logo { max-height: 8mm; max-width: 10mm; object-fit: contain; flex: 0 0 auto; }
  .idc-company {
    font-size: 8pt; font-weight: 700; color: ${BLUE}; line-height: 1.1; text-align: center;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  .idc-title {
    align-self: center; margin: 0.8mm 0; padding: 0.2mm 3mm; border-radius: 3mm;
    background: ${BLUE}; color: #fff; font-size: 7.5pt; font-weight: 700; line-height: 1.3;
  }
  .idc-photo {
    align-self: center; width: 21mm; height: 26mm; border: 0.3mm solid ${BLUE};
    object-fit: cover; background: #f1f5f9; flex: 0 0 auto;
  }
  .idc-table { width: 100%; border-collapse: collapse; table-layout: fixed; margin-top: 1mm; }
  .idc-table td {
    border: 0.2mm solid ${BLUE}; padding: 0.3mm 0.7mm; font-size: 7pt; line-height: 1.3; vertical-align: middle;
  }
  .idc-table td.idc-k { width: 42%; }
  .idc-v { font-weight: 600; overflow-wrap: anywhere; line-height: 1.3; min-height: 1.3em;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .idc-v1 { -webkit-line-clamp: 1; }
  .idc-v3 { -webkit-line-clamp: 3; }
  .idc-signs { margin-top: auto; display: flex; gap: 3mm; align-items: flex-end; }
  .idc-sign { flex: 1; text-align: center; font-size: 6pt; line-height: 1.1; }
  .idc-sign-img { height: 5mm; display: flex; align-items: flex-end; justify-content: center; }
  .idc-sign-img img { max-height: 5mm; max-width: 100%; object-fit: contain; }
  .idc-sign-line { border-top: 0.2mm solid #111; margin-top: 0.3mm; padding-top: 0.3mm; }

  .idc-rules { margin: 0; padding: 0; list-style: none; font-size: 7pt; line-height: 1.2; flex: 0 1 auto; overflow: hidden; }
  .idc-rules li { display: flex; gap: 0.6mm; margin-bottom: 0.3mm; }
  .idc-rules li span:first-child { flex: 0 0 auto; }
  .idc-emergency { margin-top: auto; display: flex; gap: 1mm; align-items: flex-end; }
  .idc-emergency-text { flex: 1; min-width: 0; font-size: 7pt; line-height: 1.2; }
  .idc-emergency-title { font-weight: 700; color: ${BLUE}; }
  .idc-line { overflow-wrap: anywhere; }
`;

const CardFront = ({ row, lang, issueDate, settings, assetUrl }: Omit<Props, 'rows' | 'layout'> & { row: any }) => {
  const L = CARD_LABELS[lang];
  const company = settings?.company;
  const logo = assetUrl(company?.logo_path);
  const photo = assetUrl(row.photo_path);
  const signature = assetUrl(settings?.signature_path);
  const idNo = row.card_no || row.employee_serial || '';
  const lines: [string, string, boolean?][] = [
    [L.name, pick(row, 'name', lang)],
    [L.designation, pick(row, 'designation_name', lang)],
    [L.department, pick(row, 'department_name', lang)],
    [L.idNo, cardDigits(idNo, lang), true],
    [L.bloodGroup, String(row.blood_group || ''), true],
    [L.joiningDate, cardDigits(cardDate(row.joning_dt || row.joining_date), lang), true],
    [L.issueDate, cardDigits(cardDate(issueDate), lang), true],
  ];

  return (
    <div className="idc-card">
      <div className="idc-frame">
        <div className="idc-head">
          {logo ? <img className="idc-logo" src={logo} alt="" onError={hideBroken} /> : null}
          <div className="idc-company">{pick(company, 'name', lang)}</div>
        </div>
        <div className="idc-title">{L.title}</div>
        {photo ? <img className="idc-photo" src={photo} alt="" onError={hideBroken} /> : <div className="idc-photo" />}
        <table className="idc-table">
          <tbody>
            {lines.map(([label, value, oneLine]) => (
              <tr key={label}>
                <td className="idc-k">{label}</td>
                <td>
                  <div className={`idc-v${oneLine ? ' idc-v1' : ''}`}>{value}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="idc-signs">
          <div className="idc-sign">
            <div className="idc-sign-img" />
            <div className="idc-sign-line">{L.employeeSign}</div>
          </div>
          <div className="idc-sign">
            <div className="idc-sign-img">{signature ? <img src={signature} alt="" onError={hideBroken} /> : null}</div>
            <div className="idc-sign-line">{L.authoritySign}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

const CardBack = ({ row, lang, issueDate, settings }: Omit<Props, 'rows' | 'layout' | 'assetUrl'> & { row: any }) => {
  const L = CARD_LABELS[lang];
  const company = settings?.company;
  const branch = settings?.branch;
  const years = Number(settings?.validity_years) || 5;
  const rules = ruleLines(lang === 'bn' ? settings?.rules_bn : settings?.rules_en);
  const idNo = String(row.card_no || row.employee_serial || '');
  const expiry = cardDigits(cardDate(addYears(issueDate, years)), lang);
  // No issue date (left blank to write by hand) means no expiry date either.
  const validity = `${cardDigits(years, lang)} ${L.years}${expiry ? ` (${lang === 'bn' ? `${expiry} ${L.until}` : `${L.until} ${expiry}`})` : ''}`;
  const contactName = pick(branch, 'name', lang) || pick(company, 'name', lang);
  // What a phone reads on scanning: plain English lines, empty ones left out,
  // short enough to stay scannable at 14 mm (owner, 12 Dec 2026).
  const qrText = [
    idNo && `ID: ${idNo}`,
    row.name && `Name: ${row.name}`,
    row.designation_name && `Designation: ${row.designation_name}`,
    row.mobile && `Mobile: ${row.mobile}`,
    row.blood_group && `Blood: ${row.blood_group}`,
    company?.name,
  ].filter(Boolean).join('\n');
  const contactAddress = pick(branch, 'address', lang) || pick(company, 'address', lang);

  return (
    <div className="idc-card">
      <div className="idc-frame">
        <ol className="idc-rules">
          {rules.map((rule, i) => (
            <li key={i}>
              <span>{cardDigits(i + 1, lang)}.</span>
              <span>{rule}</span>
            </li>
          ))}
        </ol>
        <table className="idc-table">
          <tbody>
            <tr>
              <td className="idc-k">{L.permanentAddress}</td>
              <td><div className="idc-v idc-v3">{pick(row, 'permanent_address', lang)}</div></td>
            </tr>
            <tr>
              <td className="idc-k">{L.mobile}</td>
              <td><div className="idc-v idc-v1">{cardDigits(row.mobile, lang)}</div></td>
            </tr>
            <tr>
              <td className="idc-k">{L.nid}</td>
              <td><div className="idc-v idc-v1">{cardDigits(row.nid, lang)}</div></td>
            </tr>
            <tr>
              <td className="idc-k">{L.validity}</td>
              <td><div className="idc-v">{validity}</div></td>
            </tr>
          </tbody>
        </table>
        <div className="idc-emergency">
          <div className="idc-emergency-text">
            <div className="idc-emergency-title">{L.emergency}</div>
            {contactName ? <div className="idc-line">{contactName}</div> : null}
            {contactAddress ? <div className="idc-line">{contactAddress}</div> : null}
            {branch?.phone ? <div className="idc-line">{L.phone}: {cardDigits(branch.phone, lang)}</div> : null}
            {branch?.email ? <div className="idc-line">{L.email}: {branch.email}</div> : null}
          </div>
          {qrText ? (
            // SVG, not canvas: a canvas QR prints at screen resolution and scans badly.
            <QRCode type="svg" value={qrText} errorLevel="L" size={60} bordered={false} style={{ width: '14mm', height: '14mm', padding: 0, flex: '0 0 auto' }} />
          ) : null}
        </div>
      </div>
    </div>
  );
};

const chunk = <T,>(list: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
};

const EmployeeIdCardsPrint = React.forwardRef<HTMLDivElement, Props>(({ rows, layout, ...card }, ref) => {
  const front = (row: any) => <CardFront row={row} {...card} />;
  const back = (row: any) => <CardBack row={row} {...card} />;
  let pages: React.ReactNode[] = [];

  if (layout === 'duplex') {
    chunk(rows, 9).forEach((group, g) => {
      const slots = Array.from({ length: 9 }, (_, i) => group[i]);
      // The back sheet is the front seen from behind: each row reads right to left.
      const mirrored = [2, 1, 0, 5, 4, 3, 8, 7, 6].map((i) => slots[i]);
      pages.push(
        <div className="idc-page idc-page-a4" key={`f${g}`}>
          <div className="idc-grid idc-grid-duplex">
            {slots.map((row, i) => <div key={i} className={row ? 'idc-cut' : ''}>{row ? front(row) : null}</div>)}
          </div>
        </div>,
        <div className="idc-page idc-page-a4" key={`b${g}`}>
          <div className="idc-grid idc-grid-duplex">
            {mirrored.map((row, i) => <div key={i} className={row ? 'idc-cut' : ''}>{row ? back(row) : null}</div>)}
          </div>
        </div>,
      );
    });
  } else if (layout === 'side') {
    pages = chunk(rows, 4).map((group, g) => (
      <div className="idc-page idc-page-a4l" key={g}>
        <div className="idc-grid idc-grid-side">
          {group.map((row, i) => (
            <div className="idc-pair" key={i}>
              <div className="idc-cut">{front(row)}</div>
              <div className="idc-cut">{back(row)}</div>
            </div>
          ))}
        </div>
      </div>
    ));
  } else {
    rows.forEach((row, i) => {
      pages.push(
        <div className="idc-page idc-page-pvc" key={`f${i}`}>{front(row)}</div>,
        <div className="idc-page idc-page-pvc" key={`b${i}`}>{back(row)}</div>,
      );
    });
  }

  return (
    <div ref={ref} className={`idc-root idc-${card.lang}`}>
      <style>{STYLES(layout)}</style>
      {pages}
    </div>
  );
});

EmployeeIdCardsPrint.displayName = 'EmployeeIdCardsPrint';

export default EmployeeIdCardsPrint;
