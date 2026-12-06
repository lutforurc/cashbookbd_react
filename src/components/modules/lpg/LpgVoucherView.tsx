import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useReactToPrint } from 'react-to-print';
import { FiArrowLeft, FiEdit2, FiPrinter } from 'react-icons/fi';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Loader from '../../../common/Loader';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { hasPermission } from '../../utils/permissionChecker';
import httpService from '../../services/httpService';
import { LPG_TRX_API, LPG_TRX_ROUTES, LPG_VOUCHER_TYPES, day, failToast, lpgEditPath, lpgList, lpgTypePermission, money, unwrap } from './lpgTrxShared';
import { qty } from './lpgShared';
import PadPrinting from '../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../utils/utils-functions/PrintFooter';

/** One LPG voucher, read-only, with its own print. */
const LpgVoucherView = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const settings = useSelector((s: any) => s.settings?.data);
  const permissions = settings?.permissions ?? [];
  const [v, setV] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  // Refill Purchase and Sale show on one table, so they fit A4 portrait; other types keep their paper.
  const isSale = Number(v?.type) === 2;
  const oneTable = isSale || Number(v?.type) === 1;
  const print = useReactToPrint({
    contentRef: printRef,
    documentTitle: v?.vr_no || 'LPG',
    pageStyle: oneTable ? '@page { size: A4 portrait; margin: 10mm; }' : undefined,
  });

  useEffect(() => {
    setLoading(true);
    httpService
      .get(LPG_TRX_API.voucher(id))
      .then((res) => setV(unwrap(res)))
      .catch((error) => failToast(error, t('lpgTrx:loadFailed')))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Save & Print and the list's print icon land here with ?print=1.
  useEffect(() => {
    if (!v || searchParams.get('print') !== '1') return;
    searchParams.delete('print');
    setSearchParams(searchParams, { replace: true });
    window.setTimeout(() => print(), 0);
  }, [v]); // eslint-disable-line react-hooks/exhaustive-deps

  const allLines = lpgList(v?.lines);
  const lines = allLines.filter((l: any) => l.kind !== 'item');
  const itemLines = allLines.filter((l: any) => l.kind === 'item');
  const editPath = v ? lpgEditPath(v) : null;
  // A sale keeps the customer's name/mobile/address on its sales master (cash customers too).
  const who = v?.customer?.name ? v.customer : v?.party_name ? { name: v.party_name } : null;
  const th = 'border border-[rgb(var(--c-border))] px-2 py-1 font-medium print:border-black';
  const td = 'border border-[rgb(var(--c-border))] px-2 py-1 print:border-black';
  // Shrinks a column to its content, leaving the free width to Description.
  const fit = 'w-[1%] whitespace-nowrap';
  const cylLabel = (l: any) => l.cylinder_name || `${l.brand_name ?? ''} ${l.size_name ?? ''}`.trim() || `#${l.lpg_cylinder_id}`;
  // A sale's returned empties ride under the refill of their size, as the sale form pairs them;
  // one with no refill of its size keeps its own row.
  const size = (l: any) => String(l.pack_size_id ?? l.size_name);
  const rows: any[] = lines.filter((l: any) => l.kind !== 'empty_in').map((l: any) => ({ ...l, empties: [] }));
  lines
    .filter((l: any) => l.kind === 'empty_in')
    .forEach((e: any) => {
      const sameSize = rows.filter((r) => r.kind === 'refill' && size(r) === size(e));
      const host = sameSize.find((r) => !r.empties.length) ?? sameSize[0];
      if (host) host.empties.push(e);
      else rows.push({ ...e, empties: [] });
    });
  const totals: [string, any][] = v
    ? ([
        ['gasTotal', v.gas_amount],
        ['cylinderTotal', v.cylinder_amount],
        ['exchangeTotal', v.exchange_charge],
        ['itemsTotal', v.item_amount ?? itemLines.reduce((s: number, l: any) => s + Number(l.amount || 0), 0)],
        ['discount', v.discount],
        ['total', v.total],
        ['paid', v.paid],
      ] as [string, any][]).filter(([key, value]) => key === 'total' || (oneTable && key === 'paid') || Number(value))
    : [];

  return (
    <div className="pb-6">
      <HelmetTitle title={t('lpgTrx:titles.view', { no: v?.vr_no ?? '' })} />
      {loading ? <Loader /> : null}

      <div className="mb-3 flex flex-wrap gap-2">
        <ButtonLoading onClick={() => navigate(LPG_TRX_ROUTES.list)} buttonLoading={false} label={t('lpgTrx:backToList')} icon={<FiArrowLeft className="text-lg" />} />
        {v && editPath && hasPermission(permissions, lpgTypePermission(v.type)) ? (
          <ButtonLoading onClick={() => navigate(editPath)} buttonLoading={false} label={t('lpgTrx:edit')} icon={<FiEdit2 className="text-lg" />} />
        ) : null}
        {v ? <ButtonLoading onClick={() => print()} buttonLoading={false} variant="primary" label={t('lpgTrx:print')} icon={<FiPrinter className="text-lg" />} /> : null}
      </div>

      {v && (
        <div ref={printRef} className="rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4 text-sm print:border-0 print:p-6 print:text-black">
          {/* Letterhead and voucher kind belong to the paper only; the screen has its own title. */}
          <div className="mb-3 hidden text-center print:block">
            <PadPrinting />
            <p className="mt-1 text-base font-semibold underline">{t(`lpgTrx:types.${LPG_VOUCHER_TYPES[Number(v.type)] ?? 'sale'}`)}</p>
          </div>
          <div className="mb-3 grid grid-cols-2 gap-1">
            <span>
              {t('lpgTrx:vrNo')}: <b>{v.vr_no || (v.mtm_id ? `#${v.id}` : t('lpgTrx:opening'))}</b>
            </span>
            <span className="text-right">
              {t('lpgTrx:date')}: {day(v.vr_date)}
            </span>
            {who ? (
              <span className="col-span-2">
                {t('lpgTrx:party')}: <b>{who.name}</b>
                {who.mobile ? ` · ${who.mobile}` : ''}
                {who.address ? ` · ${who.address}` : ''}
              </span>
            ) : null}
            {v.money ? (
              <span className="col-span-2">
                {t(v.money.direction === 'out' ? 'lpgTrx:wePay' : 'lpgTrx:weReceive')}: <b>{money(v.money.amount)}</b>
                {v.money.account_name ? ` · ${v.money.account_name}` : ''}
              </span>
            ) : null}
          </div>

          {oneTable ? (
            <table className="mb-3 w-full border-collapse text-left">
              <thead>
                <tr>
                  <th className={`${th} ${fit}`}>#</th>
                  <th className={th}>{t('lpgTrx:description')}</th>
                  <th className={`${th} ${fit} min-w-24 text-left`}>{t('lpgTrx:kind')}</th>
                  <th className={`${th} ${fit} text-right`}>{t('lpgTrx:qty')}</th>
                  <th className={`${th} ${fit} min-w-28 text-right`}>{t('lpgTrx:rate')}</th>
                  <th className={`${th} ${fit} min-w-32 text-right`}>{t('lpgTrx:amount')}</th>
                </tr>
              </thead>
              <tbody>
                {[...rows, ...itemLines]
                  // An other-brand empty's exchange charge is a line of its own (owner, 6 Dec 2026).
                  .flatMap((l: any) => [
                    l,
                    ...(l.kind === 'item' ? [] : (l.empties ?? []))
                      .filter((e: any) => Number(e.amount))
                      .map((e: any) => ({ ...e, id: `charge-${e.id ?? l.id}`, chargeLine: true })),
                  ])
                  .map((l: any, i: number) => {
                  if (l.chargeLine) {
                    const n = Number(l.qty) || 1;
                    return (
                      <tr key={l.id} className="align-top">
                        <td className={`${td} ${fit}`}>{i + 1}</td>
                        <td className={td}>
                          {t('lpgTrx:exchangeCharge')}
                          <div className="text-xs opacity-75">{t('lpgTrx:emptyReceivedLine')}: {cylLabel(l)}</div>
                        </td>
                        <td className={`${td} ${fit} text-left`}>{t('lpgTrx:exchangeCharge')}</td>
                        <td className={`${td} ${fit} text-right`}>{qty(l.qty)}</td>
                        <td className={`${td} ${fit} text-right`}>{money(Number(l.amount) / n)}</td>
                        <td className={`${td} ${fit} text-right`}>{money(l.amount)}</td>
                      </tr>
                    );
                  }
                  const item = l.kind === 'item';
                  const parts = [
                    ['gas', l.gas_rate],
                    ['cylinder', l.cylinder_rate],
                    ['exchangeCharge', l.charge],
                  ].filter(([, value]) => Number(value));
                  const rate = item ? Number(l.rate ?? l.gas_rate) : parts.reduce((s, [, value]) => s + Number(value), 0);
                  const empties: any[] = item ? [] : l.empties ?? [];
                  const amount = Number(l.amount || 0);
                  const priced = amount !== 0;
                  return (
                    <tr key={l.id ?? i} className="align-top">
                      <td className={`${td} ${fit}`}>{i + 1}</td>
                      <td className={td}>
                        {item ? l.product_name || l.name || `#${l.product_id}` : cylLabel(l)}
                        {parts.length > 1 ? (
                          <div className="text-xs opacity-75">{parts.map(([key, value]) => `${t(`lpgTrx:${key}`)} ${money(value)}`).join(' + ')}</div>
                        ) : null}
                        {empties.map((e, k) => (
                          <div key={e.id ?? k} className="text-xs opacity-75">
                            {t('lpgTrx:emptyReceivedLine')}: {cylLabel(e)} × {qty(e.qty)}
                          </div>
                        ))}
                      </td>
                      <td className={`${td} ${fit} text-left`}>
                        {l.kind === 'package'
                          ? t('lpgTrx:newCylinder')
                          : t(`lpgTrx:kinds.${isSale && l.kind === 'empty_in' ? 'empty_back' : l.kind}`, l.kind)}
                      </td>
                      <td className={`${td} ${fit} text-right`}>
                        {qty(l.qty)}
                        {item && l.unit_name ? ` ${l.unit_name}` : ''}
                      </td>
                      <td className={`${td} ${fit} text-right`}>{priced && rate ? money(rate) : '—'}</td>
                      <td className={`${td} ${fit} text-right`}>{priced ? money(amount) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
          <>
          <table className="mb-3 w-full border-collapse text-left">
            <thead>
              <tr>
                <th className={th}>#</th>
                <th className={th}>{t('lpgTrx:cylinder')}</th>
                <th className={th}>{t('lpgTrx:kind')}</th>
                <th className={`${th} text-right`}>{t('lpgTrx:qty')}</th>
                <th className={`${th} text-right`}>{t('lpgTrx:gasRate')}</th>
                <th className={`${th} text-right`}>{t('lpgTrx:cylinderRate')}</th>
                <th className={`${th} text-right`}>{t('lpgTrx:exchangeCharge')}</th>
                <th className={`${th} text-right`}>{t('lpgTrx:amount')}</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l: any, i: number) => (
                <tr key={l.id ?? i}>
                  <td className={td}>{i + 1}</td>
                  <td className={td}>{cylLabel(l)}</td>
                  <td className={td}>
                    {t(`lpgTrx:kinds.${l.kind}`, l.kind)}
                    {l.kind === 'damaged' && l.item ? ` (${t(`lpgTrx:${l.item === 'full' ? 'full' : 'empty'}`)})` : ''}
                  </td>
                  <td className={`${td} text-right`}>{qty(l.qty)}</td>
                  <td className={`${td} text-right`}>{Number(l.gas_rate) ? money(l.gas_rate) : ''}</td>
                  <td className={`${td} text-right`}>{Number(l.cylinder_rate) ? money(l.cylinder_rate) : ''}</td>
                  <td className={`${td} text-right`}>{Number(l.charge) ? money(l.charge) : ''}</td>
                  <td className={`${td} text-right`}>{Number(l.amount) ? money(l.amount) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {itemLines.length ? (
            <table className="mb-3 w-full border-collapse text-left">
              <thead>
                <tr>
                  <th className={th}>#</th>
                  <th className={th}>{t('lpgTrx:accessories')}</th>
                  <th className={`${th} text-right`}>{t('lpgTrx:qty')}</th>
                  <th className={`${th} text-right`}>{t('lpgTrx:rate')}</th>
                  <th className={`${th} text-right`}>{t('lpgTrx:amount')}</th>
                </tr>
              </thead>
              <tbody>
                {itemLines.map((l: any, i: number) => (
                  <tr key={l.id ?? i}>
                    <td className={td}>{i + 1}</td>
                    <td className={td}>{l.product_name || l.name || `#${l.product_id}`}</td>
                    <td className={`${td} text-right`}>
                      {qty(l.qty)} {l.unit_name || ''}
                    </td>
                    <td className={`${td} text-right`}>{money(l.rate ?? l.gas_rate)}</td>
                    <td className={`${td} text-right`}>{money(l.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
          </>
          )}

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-md">
              {v.note ? (
                <p>
                  {t('lpgTrx:note')}: {v.note}
                </p>
              ) : null}
              {Array.isArray(v.owed_now) && v.owed_now.length ? (
                <p className="mt-1">
                  {t('lpgTrx:owedNow')}: {v.owed_now.map((o: any) => `${o.size_name}: ${qty(o.owed)}`).join(', ')}
                </p>
              ) : null}
            </div>
            {totals.length ? (
              <table className="min-w-[16rem] border-collapse">
                <tbody>
                  {totals.map(([key, value]) => (
                    <tr key={key} className={key === 'total' ? 'font-semibold' : ''}>
                      <td className={td}>{t(`lpgTrx:${key}`)}</td>
                      <td className={`${td} text-right`}>{money(value)}</td>
                    </tr>
                  ))}
                  {Number(v.total) ? (
                    <tr>
                      <td className={td}>{t('lpgTrx:due')}</td>
                      <td className={`${td} text-right`}>{money(Number(v.total) - Number(v.paid || 0))}</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            ) : null}
          </div>
          <div className="mt-12 hidden justify-between print:flex">
            <span className="border-t border-black px-4 pt-1">{t('lpgTrx:customerSign')}</span>
            <span className="border-t border-black px-4 pt-1">{t('lpgTrx:authorisedSign')}</span>
          </div>
          <div className="hidden print:block">
            <PrintFooter fixed fontSize={10} />
          </div>
        </div>
      )}
    </div>
  );
};

export default LpgVoucherView;
