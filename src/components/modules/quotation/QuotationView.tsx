import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Loader from '../../../common/Loader';
import httpService from '../../services/httpService';
import { API_QUOTATION_SHOW_URL } from '../../services/apiRoutes';
import routes from '../../services/appRoutes';
import QuotationPrintButton from './QuotationPrintButton';
import {
  ExpiredBadge,
  QuotationActions,
  QuotationStatusChip,
  day,
  failToast,
  lineTotal,
  money,
  quotationNo,
  unwrap,
  withPercent,
} from './quotationShared';

/** One quotation, read-only: items, totals, revisions and the invoices made from it. */
const QuotationView = ({ notice }: { notice?: string }) => {
  const { t } = useTranslation('common');
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const printBox = useRef<HTMLDivElement>(null);

  const load = () => {
    setLoading(true);
    httpService
      .get(`${API_QUOTATION_SHOW_URL}${id}`)
      .then((res) => setQ(unwrap(res)))
      .catch((error) => failToast(error, t('quotation.loadFailed')))
      .finally(() => setLoading(false));
  };

  useEffect(load, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Save & Print lands here with ?print=1: press the print button once.
  useEffect(() => {
    if (!q || searchParams.get('print') !== '1') return;
    printBox.current?.querySelector('button')?.click();
    searchParams.delete('print');
    setSearchParams(searchParams, { replace: true });
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const th = 'px-3 py-2 font-medium whitespace-nowrap';
  const td = 'px-3 py-2 align-top text-[rgb(var(--c-text))]';
  const section = 'rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3';
  const items: any[] = Array.isArray(q?.items) ? q.items : [];
  const revisions: any[] = Array.isArray(q?.revisions) ? q.revisions : [];
  const invoices: any[] = Array.isArray(q?.invoices) ? q.invoices : [];
  const who = q?.customer
    ? [q.customer.name, q.customer.mobile, q.customer.address]
    : [q?.prospect_name, q?.prospect_mobile, q?.prospect_address];

  return (
    <div className="pb-6">
      <HelmetTitle title={t('quotation.viewTitle', { no: quotationNo(q) })} />
      {loading ? <Loader /> : null}
      {notice ? (
        <div className="mb-3 rounded-md border border-amber-400 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-100">
          {notice}
        </div>
      ) : null}

      {q && (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-semibold">{quotationNo(q)}</span>
              <QuotationStatusChip status={q.status} />
              {q.is_expired ? <ExpiredBadge /> : null}
            </div>
            <QuotationActions row={q} showView={false} onChanged={load} />
            <div ref={printBox} className="hidden">
              <QuotationPrintButton id={Number(q.id)} />
            </div>
          </div>

          <div className="mb-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className={section}>
              <p className="text-xs text-[rgb(var(--c-text-muted))]">
                {q.customer ? t('quotation.customer') : t('quotation.prospect')}
              </p>
              {who.filter(Boolean).map((line, index) => (
                <p key={index} className={index === 0 ? 'font-medium' : 'text-sm'}>
                  {line}
                </p>
              ))}
            </div>
            <div className={`${section} grid grid-cols-2 gap-1 text-sm`}>
              <span>{t('quotation.date')}</span>
              <span>{day(q.quotation_date)}</span>
              <span>{t('quotation.validUntil')}</span>
              <span>{day(q.valid_until) || '-'}</span>
              {q.created_by_name ? (
                <>
                  <span>{t('quotation.createdBy')}</span>
                  <span>{q.created_by_name}</span>
                </>
              ) : null}
            </div>
          </div>

          <div className="mb-3 overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
            <table className="w-full text-sm text-left">
              <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
                <tr>
                  <th className={th}>#</th>
                  <th className={th}>{t('quotation.product')}</th>
                  <th className={`${th} text-right`}>{t('quotation.qty')}</th>
                  <th className={`${th} text-right`}>{t('quotation.rate')}</th>
                  <th className={`${th} text-right`}>{t('quotation.lineTotal')}</th>
                  <th className={`${th} text-right`}>{t('quotation.invoicedQty')}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => (
                  <tr key={item.id ?? index} className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                    <td className={td}>{index + 1}</td>
                    <td className={td}>
                      {item.product_code ? `${item.product_code} - ` : ''}
                      {item.product_name}
                      {item.description ? <span className="block text-xs text-[rgb(var(--c-text-muted))]">{item.description}</span> : null}
                    </td>
                    <td className={`${td} text-right whitespace-nowrap`}>
                      {Number(item.qty)} {item.unit_name || ''}
                    </td>
                    <td className={`${td} text-right`}>{money(item.rate)}</td>
                    <td className={`${td} text-right font-medium`}>{money(item.line_total ?? lineTotal(item))}</td>
                    <td className={`${td} text-right`}>{Number(item.invoiced_qty) || '-'}</td>
                  </tr>
                ))}
                <tr className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-head))]">
                  <td className={td} colSpan={4}>
                    {t('quotation.subtotal')} {money(q.subtotal)} · {withPercent(t('uiLabel.TDS / VAT'), q.vat_percent)} {money(q.vat)} ·{' '}
                    {withPercent(t('quotation.discount'), q.discount_percent)} {money(q.discount)}
                  </td>
                  <td className={`${td} text-right font-semibold`}>{money(q.total)}</td>
                  <td className={td} />
                </tr>
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className={section}>
              <p className="mb-1 font-medium">{t('quotation.terms')}</p>
              <p className="whitespace-pre-line text-sm">{q.terms || '-'}</p>
              {q.notes ? (
                <>
                  <p className="mt-2 mb-1 font-medium">{t('quotation.notes')}</p>
                  <p className="whitespace-pre-line text-sm">{q.notes}</p>
                </>
              ) : null}
            </div>
            <div className={section}>
              <p className="mb-1 font-medium">{t('quotation.revisions')}</p>
              {revisions.length ? (
                <ul className="text-sm">
                  {revisions.map((rev) => (
                    <li key={rev.id} className="flex items-center justify-between gap-2 py-0.5">
                      {Number(rev.id) === Number(q.id) ? (
                        <span className="font-medium">{t('quotation.revisionNo', { rev: rev.revision })}</span>
                      ) : (
                        <Link className="text-blue-600 underline dark:text-blue-300" to={routes.quotation_view.replace(':id', String(rev.id))}>
                          {t('quotation.revisionNo', { rev: rev.revision })}
                        </Link>
                      )}
                      <span className="flex items-center gap-1">
                        {day(rev.quotation_date)} <QuotationStatusChip status={rev.status} />
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm">-</p>
              )}
            </div>
            <div className={section}>
              <p className="mb-1 font-medium">{t('quotation.linkedInvoices')}</p>
              {invoices.length ? (
                <ul className="text-sm">
                  {invoices.map((inv) => (
                    <li key={inv.id} className="flex justify-between gap-2 py-0.5">
                      <span>
                        {inv.vr_no} · {day(inv.vr_date)}
                      </span>
                      <span>{money(inv.total)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm">{t('quotation.noInvoices')}</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default QuotationView;
