import { useEffect, useMemo, useRef, useState } from 'react';
import { useReactToPrint } from 'react-to-print';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import dayjs from 'dayjs';
import { FiRefreshCw, FiSave } from 'react-icons/fi';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading, PrintButton } from '../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../utils/fields/DatePicker';
import InputElement from '../../utils/fields/InputElement';
import httpService from '../../services/httpService';
import { API_ZAKAT_URL } from '../../services/apiRoutes';
import { failToast, money, unwrap } from '../quotation/quotationShared';
import { tableHead, tableRow, tableWrap, td, th } from '../halkhata/HalkhataList';
import { NISAB_BHORI, ZakatGroup, countedAmount, zakatSummary } from './zakatMath';
import ZakatPrint from './ZakatPrint';
import { useSavedPaper } from '../../utils/print-designer/useSavedPaper';
import { zakatRows } from '../../utils/print-designer/papers/zakatPaper';

type Group = ZakatGroup & { section: string; name: string; included: boolean };

/**
 * Zakat: the business's zakatable wealth on a date, read off the Balance Sheet.
 * Every group can be ticked in or out, stock can be put at market value, and
 * the nisab is worked from the gold or silver price typed. The ticks, the basis
 * and the prices are saved for the branch, so next year opens the same way.
 */
const ZakatReport = () => {
  const { t } = useTranslation();
  const [date, setDate] = useState<Date | null>(new Date());
  const [groups, setGroups] = useState<Group[]>([]);
  const [included, setIncluded] = useState<Record<string, boolean>>({});
  const [marketValue, setMarketValue] = useState<Record<string, string>>({});
  const [basis, setBasis] = useState<'gold' | 'silver'>('silver');
  const [goldPrice, setGoldPrice] = useState('');
  const [silverPrice, setSilverPrice] = useState('');
  const [asOn, setAsOn] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = () => {
    if (!date) return;
    setLoading(true);
    httpService
      .get(API_ZAKAT_URL + '/report', { params: { date: dayjs(date).format('DD/MM/YYYY') } })
      .then((res) => {
        const data = unwrap(res);
        const list: Group[] = data?.groups ?? [];
        setGroups(list);
        setIncluded(Object.fromEntries(list.map((g) => [g.key, Boolean(g.included)])));
        setMarketValue({});
        setAsOn(data?.as_on ?? '');
        const s = data?.settings ?? {};
        setBasis(s.basis === 'gold' ? 'gold' : 'silver');
        setGoldPrice(Number(s.gold_price) > 0 ? String(s.gold_price) : '');
        setSilverPrice(Number(s.silver_price) > 0 ? String(s.silver_price) : '');
      })
      .catch((error) => failToast(error, t('zakat:loadFailed')))
      .finally(() => setLoading(false));
  };

  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  const summary = useMemo(
    () => zakatSummary({ groups, included, marketValue, basis, goldPrice: Number(goldPrice) || 0, silverPrice: Number(silverPrice) || 0 }),
    [groups, included, marketValue, basis, goldPrice, silverPrice],
  );

  const save = async () => {
    setSaving(true);
    try {
      const res = await httpService.post(API_ZAKAT_URL + '/settings', {
        basis,
        gold_price: Number(goldPrice) || 0,
        silver_price: Number(silverPrice) || 0,
        groups: included,
      });
      if (res?.data?.success === false) throw new Error(res.data.message);
      toast.success(t('zakat:saved'));
    } catch (error) {
      failToast(error, t('zakat:saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const printRef = useRef<HTMLDivElement>(null);
  const handleOldPrint = useReactToPrint({ contentRef: printRef, documentTitle: t('zakat:title') });
  // The branch's saved Paper Layout (`zakat_report`) when there is one, else the sheet above.
  const { printPaper, paper } = useSavedPaper('zakat_report', t('zakat:title'));
  const handlePrint = () =>
    printPaper({
      fallback: () => handleOldPrint(),
      build: () => {
        const counted = groups.filter((g) => included[g.key]);
        const price = basis === 'gold' ? Number(goldPrice) || 0 : Number(silverPrice) || 0;
        return {
          basic: {
            zk_title: t('zakat:title'),
            zk_as_on: t('zakat:asOn', { date: asOn }),
            zk_basis: t(`zakat:basis_${basis}`, { bhori: NISAB_BHORI[basis] }),
            zk_price: price,
            zk_status: summary.priceMissing ? t('zakat:enterPrice') : summary.reached ? t('zakat:due') : t('zakat:notReached'),
            zk_note: t('zakat:note'),
            zk_total_assets: summary.assets,
            zk_total_liabilities: summary.liabilities,
            zk_net: summary.net,
            zk_nisab: summary.nisab,
            zk_zakat: summary.zakat,
            line_count: counted.length,
          },
          // Assets first, then the debts -- the screen's order.
          products: zakatRows(
            [...counted.filter((g) => g.side === 'asset'), ...counted.filter((g) => g.side === 'liability')].map((g) => ({
              name: g.is_stock ? t('zakat:stock') : g.name,
              section: g.section,
              side: g.side === 'asset' ? t('zakat:sideAsset') : t('zakat:sideDebt'),
              book: Number(g.amount) || 0,
              amount: countedAmount(g, marketValue),
            })),
          ),
        };
      },
    });

  const assets = groups.filter((g) => g.side === 'asset');
  const liabilities = groups.filter((g) => g.side === 'liability');
  const shown = (g: Group) => ({ ...g, counted: countedAmount(g, marketValue), included: Boolean(included[g.key]) });

  const groupTable = (title: string, list: Group[], total: number) => (
    <div className={`${tableWrap} mb-4`}>
      <table className="w-full text-sm text-left">
        <thead className={tableHead}>
          <tr>
            <th className={`${th} w-10`} />
            <th className={th}>{title}</th>
            <th className={th}>{t('zakat:col.section')}</th>
            <th className={`${th} text-right`}>{t('zakat:col.bookValue')}</th>
            <th className={`${th} text-right`}>{t('zakat:col.counted')}</th>
          </tr>
        </thead>
        <tbody>
          {list.map((g) => (
            <tr key={g.key} className={`${tableRow} ${included[g.key] ? '' : 'opacity-60'}`}>
              <td className={td}>
                <input
                  type="checkbox"
                  aria-label={g.name}
                  checked={Boolean(included[g.key])}
                  onChange={(e) => setIncluded((prev) => ({ ...prev, [g.key]: e.target.checked }))}
                />
              </td>
              <td className={td}>{g.is_stock ? t('zakat:stock') : g.name}</td>
              <td className={`${td} text-[rgb(var(--c-text-muted))]`}>{g.section}</td>
              <td className={`${td} text-right whitespace-nowrap`}>{money(g.amount)}</td>
              <td className={`${td} text-right whitespace-nowrap`}>
                {g.is_stock ? (
                  <input
                    type="number"
                    min={0}
                    aria-label={t('zakat:marketValue')}
                    placeholder={t('zakat:marketValue')}
                    className="w-36 rounded border border-[rgb(var(--c-border))] bg-transparent px-2 py-1 text-right"
                    value={marketValue[g.key] ?? ''}
                    onChange={(e) => setMarketValue((prev) => ({ ...prev, [g.key]: e.target.value }))}
                  />
                ) : included[g.key] ? (
                  money(g.amount)
                ) : (
                  '-'
                )}
              </td>
            </tr>
          ))}
          {list.length === 0 && (
            <tr className={tableRow}>
              <td colSpan={5} className="px-3 py-4 text-center text-[rgb(var(--c-text-muted))]">
                {loading ? t('zakat:loading') : t('zakat:nothing')}
              </td>
            </tr>
          )}
        </tbody>
        {list.length > 0 && (
          <tfoot className={tableHead}>
            <tr>
              <td className={th} colSpan={4}>{t('zakat:countedTotal')}</td>
              <td className={`${th} text-right`}>{money(total)}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );

  const line = (label: string, value: string, strong = false) => (
    <div className={`flex justify-between gap-4 py-1 ${strong ? 'text-base font-semibold' : ''}`}>
      <span>{label}</span>
      <span className="whitespace-nowrap">{value}</span>
    </div>
  );

  const priceField = (which: 'gold' | 'silver', value: string, set: (v: string) => void) => (
    <InputElement
      id={`zakat_${which}_price`}
      name={`${which}_price`}
      type="number"
      min={0}
      label={t(`zakat:${which}Price`)}
      value={value}
      onChange={(e) => set(e.target.value)}
    />
  );

  return (
    <div className="pb-6">
      <HelmetTitle title={t('zakat:title')} />

      <div className="mb-4 grid grid-cols-1 items-end gap-3 md:grid-cols-4">
        <InputDatePicker
          id="zakat_date"
          name="zakat_date"
          label={t('zakat:date')}
          selectedDate={date}
          setSelectedDate={setDate}
          setCurrentDate={() => undefined}
          className="w-full"
        />
        {priceField('gold', goldPrice, setGoldPrice)}
        {priceField('silver', silverPrice, setSilverPrice)}
        <div>
          <div className="mb-1 text-sm">{t('zakat:basis')}</div>
          <div className="flex gap-4 text-sm">
            {(['silver', 'gold'] as const).map((b) => (
              <label key={b} className="flex items-center gap-1">
                <input type="radio" name="zakat_basis" checked={basis === b} onChange={() => setBasis(b)} />
                {t(`zakat:basis_${b}`, { bhori: NISAB_BHORI[b] })}
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <ButtonLoading onClick={load} buttonLoading={loading} label={t('zakat:show')} className="mr-0" icon={<FiRefreshCw className="text-lg mr-2" />} />
        <ButtonLoading onClick={() => void save()} buttonLoading={saving} disabled={!groups.length} label={t('zakat:saveChoices')} className="mr-0" icon={<FiSave className="text-lg mr-2" />} />
        <PrintButton onClick={() => handlePrint()} label={t('zakat:print')} className="mr-0" disabled={!groups.length} />
      </div>

      {groupTable(t('zakat:assets'), assets, summary.assets)}
      {groupTable(t('zakat:liabilities'), liabilities, summary.liabilities)}

      <div className="max-w-xl rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))] p-4 text-sm">
        {line(t('zakat:sumAssets'), money(summary.assets))}
        {line(t('zakat:sumLiabilities'), `- ${money(summary.liabilities)}`)}
        {line(t('zakat:net'), money(summary.net), true)}
        {line(t('zakat:nisab', { bhori: NISAB_BHORI[basis] }), summary.priceMissing ? t('zakat:enterPrice') : money(summary.nisab))}
        <div className="my-2 border-t border-[rgb(var(--c-border))]" />
        {summary.priceMissing
          ? <p className="text-amber-700 dark:text-amber-400">{t('zakat:priceMissing')}</p>
          : line(summary.reached ? t('zakat:due') : t('zakat:notReached'), money(summary.zakat), true)}
      </div>

      <p className="mt-3 max-w-xl text-xs text-[rgb(var(--c-text-muted))]">{t('zakat:note')}</p>

      <div className="hidden">
        <ZakatPrint
          ref={printRef}
          asOn={asOn}
          basis={basis}
          assets={assets.map(shown)}
          liabilities={liabilities.map(shown)}
          summary={summary}
        />
      </div>
      {paper}
    </div>
  );
};

export default ZakatReport;
