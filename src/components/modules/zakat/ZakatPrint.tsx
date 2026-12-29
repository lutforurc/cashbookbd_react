import React from 'react';
import { useTranslation } from 'react-i18next';
import PadPrinting from '../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../utils/utils-functions/PrintStyles';
import { money } from '../quotation/quotationShared';
import { NISAB_BHORI } from './zakatMath';

type Row = { key: string; name: string; section: string; is_stock?: boolean; amount: number; counted: number; included: boolean };

type Props = {
  asOn: string;
  basis: 'gold' | 'silver';
  assets: Row[];
  liabilities: Row[];
  summary: { assets: number; liabilities: number; net: number; nisab: number; priceMissing: boolean; reached: boolean; zakat: number };
  fontSize?: number;
};

/**
 * The zakat calculation on paper, laid out as the other reports print: the
 * branch pad, the date, the groups that counted (those left out are not
 * printed), the sum and the note.
 */
const ZakatPrint = React.forwardRef<HTMLDivElement, Props>(({ asOn, basis, assets, liabilities, summary, fontSize = 10 }, ref) => {
  const { t } = useTranslation();
  const cell = 'border border-gray-900 px-1.5 py-1';
  const num = `${cell} text-right whitespace-nowrap`;

  const table = (title: string, rows: Row[], total: number) => (
    <table className="mb-3 w-full border-collapse" style={{ fontSize }}>
      <thead className="bg-gray-100">
        <tr>
          <th className={`${cell} text-right w-8`}>#</th>
          <th className={`${cell} text-left`}>{title}</th>
          <th className={`${cell} text-left`}>{t('zakat:col.section')}</th>
          <th className={`${cell} text-right`}>{t('zakat:col.counted')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.filter((r) => r.included).map((r, index) => (
          <tr key={r.key} className="avoid-break">
            <td className={`${cell} text-right`}>{index + 1}</td>
            <td className={cell}>{r.is_stock ? t('zakat:stock') : r.name}</td>
            <td className={cell}>{r.section}</td>
            <td className={num}>{money(r.counted)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="font-semibold">
          <td colSpan={3} className={`${cell} text-right`}>{t('zakat:countedTotal')}</td>
          <td className={num}>{money(total)}</td>
        </tr>
      </tfoot>
    </table>
  );

  const line = (label: string, value: string, strong = false) => (
    <tr className={strong ? 'font-semibold' : ''}>
      <td className={cell}>{label}</td>
      <td className={num}>{value}</td>
    </tr>
  );

  return (
    <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
      <PrintStyles orientation="portrait" />

      <div className="print-page">
        <PadPrinting />

        <h1 className="text-2xl font-bold text-center">{t('zakat:title')}</h1>
        <p className="mb-2 text-center text-xs">{t('zakat:asOn', { date: asOn })}</p>

        {table(t('zakat:assets'), assets, summary.assets)}
        {table(t('zakat:liabilities'), liabilities, summary.liabilities)}

        <table className="ml-auto w-1/2 border-collapse" style={{ fontSize }}>
          <tbody>
            {line(t('zakat:sumAssets'), money(summary.assets))}
            {line(t('zakat:sumLiabilities'), `- ${money(summary.liabilities)}`)}
            {line(t('zakat:net'), money(summary.net), true)}
            {line(t('zakat:nisab', { bhori: NISAB_BHORI[basis] }), summary.priceMissing ? '-' : money(summary.nisab))}
            {line(summary.reached ? t('zakat:due') : t('zakat:notReached'), money(summary.zakat), true)}
          </tbody>
        </table>

        <p className="mt-3 text-xs">{t('zakat:note')}</p>

        <PrintFooter fixed fontSize={fontSize} />
      </div>
    </div>
  );
});

ZakatPrint.displayName = 'ZakatPrint';
export default ZakatPrint;
