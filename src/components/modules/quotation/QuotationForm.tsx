import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import dayjs from 'dayjs';
import { FiArrowDown, FiArrowUp, FiCheck, FiPlus, FiPrinter, FiSave, FiSend, FiTrash2, FiX } from 'react-icons/fi';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Loader from '../../../common/Loader';
import { ButtonLoading, IconButton } from '../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../utils/fields/DatePicker';
import InputElement from '../../utils/fields/InputElement';
import { Textarea } from '../../utils/fields/FormControls';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import DdlMultiline from '../../utils/utils-functions/DdlMultiline';
import ProductDropdown from '../../utils/utils-functions/ProductDropdown';
import { handleInputKeyDown } from '../../utils/utils-functions/handleKeyDown';
import { FIELD_LABEL, FIELD_TEXTAREA } from '../../../theme/fieldStyles';
import httpService from '../../services/httpService';
import {
  API_QUOTATION_CUSTOMER_MATCH_URL,
  API_QUOTATION_SETTINGS_URL,
  API_QUOTATION_SHOW_URL,
  API_QUOTATION_STORE_URL,
  API_QUOTATION_UPDATE_URL,
} from '../../services/apiRoutes';
import routes from '../../services/appRoutes';
import QuotationView from './QuotationView';
import { ROW_ICON_CHIP, failToast, isEditable, lineTotal, money, percentOf, quotationNo, quotationTotals, unwrap } from './quotationShared';

type Line = {
  key: number;
  product_id: string;
  product_name: string;
  unit_id: string;
  unit_name: string;
  description: string;
  qty: string;
  rate: string;
};

type Match = { id: number; name: string; mobile?: string; address?: string; match?: string };

let nextKey = 1;
const blankLine = (): Line => ({
  key: nextKey++,
  product_id: '',
  product_name: '',
  unit_id: '',
  unit_name: '',
  description: '',
  qty: '',
  rate: '',
});

const iso = (d: Date | null) => (d ? dayjs(d).format('YYYY-MM-DD') : null);
const asDate = (value: any) => (value ? dayjs(value).toDate() : null);
const str = (value: any) => (value === null || value === undefined ? '' : String(value));

/** VAT and discount are each typed as a Fixed amount or a percent of the subtotal. */
type ValueMode = 'fixed' | 'percent';

/** New and Edit Quotation. Edit is refused (read-only) once the quote is Rejected, Converted, Superseded or Partly Invoiced. */
const QuotationForm = () => {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const { id } = useParams();
  const editing = Boolean(id);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<'' | 'draft' | 'sent' | 'print'>('');
  const [loaded, setLoaded] = useState<any>(null);

  const [customer, setCustomer] = useState<{ value: any; label: string } | null>(null);
  const [prospect, setProspect] = useState({ name: '', mobile: '', address: '' });
  const [quotationDate, setQuotationDate] = useState<Date | null>(new Date());
  const [validUntil, setValidUntil] = useState<Date | null>(null);
  // What the box holds: the amount when Fixed, the percent when Percentage.
  const [discount, setDiscount] = useState('');
  const [discountMode, setDiscountMode] = useState<ValueMode>('fixed');
  const [vat, setVat] = useState('');
  const [vatMode, setVatMode] = useState<ValueMode>('fixed');
  const [terms, setTerms] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<Line[]>([blankLine()]);

  const [matches, setMatches] = useState<Match[]>([]);
  const [matchDismissed, setMatchDismissed] = useState('');
  const matchTimer = useRef<number | undefined>(undefined);

  // New: validity and terms from the branch's Quotation Settings.
  // Edit: the saved quotation.
  useEffect(() => {
    setLoading(true);
    const job = editing
      ? httpService.get(`${API_QUOTATION_SHOW_URL}${id}`).then((res) => {
          const q = unwrap(res);
          setLoaded(q);
          if (q?.customer_id) setCustomer({ value: q.customer_id, label: q.customer?.name || q.customer_name || `#${q.customer_id}` });
          setProspect({ name: str(q?.prospect_name), mobile: str(q?.prospect_mobile), address: str(q?.prospect_address) });
          setQuotationDate(asDate(q?.quotation_date));
          setValidUntil(asDate(q?.valid_until));
          const discountPct = q?.discount_percent ?? null;
          setDiscountMode(discountPct === null ? 'fixed' : 'percent');
          setDiscount(discountPct !== null ? str(discountPct) : Number(q?.discount) ? str(q.discount) : '');
          const vatPct = q?.vat_percent ?? null;
          setVatMode(vatPct === null ? 'fixed' : 'percent');
          setVat(vatPct !== null ? str(vatPct) : Number(q?.vat) ? str(q.vat) : '');
          setTerms(str(q?.terms));
          setNotes(str(q?.notes));
          const items = Array.isArray(q?.items) ? q.items : [];
          setLines(
            items.length
              ? items.map((item: any) => ({
                  key: nextKey++,
                  product_id: str(item.product_id),
                  product_name: str(item.product_name),
                  unit_id: str(item.unit_id),
                  unit_name: str(item.unit_name),
                  description: str(item.description),
                  qty: str(item.qty),
                  rate: str(item.rate),
                }))
              : [blankLine()],
          );
        })
      : httpService.get(API_QUOTATION_SETTINGS_URL).then((res) => {
          const s = unwrap(res);
          const days = Number(s?.validity_days) || 15;
          setValidUntil(dayjs().add(days, 'day').toDate());
          setTerms(str(s?.terms));
        });
    job
      .catch((error) => {
        failToast(error, t('quotation.loadFailed'));
        if (!editing) setValidUntil(dayjs().add(15, 'day').toDate());
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Typing a prospect's mobile or name looks the company's customers up, so
  // the same person is not quoted twice under two names.
  useEffect(() => {
    window.clearTimeout(matchTimer.current);
    const mobile = prospect.mobile.replace(/\D/g, '');
    const name = prospect.name.trim();
    const probe = `${mobile}|${name.toLowerCase()}`;
    if (customer || (mobile.length < 6 && name.length < 3) || probe === matchDismissed) {
      setMatches([]);
      return;
    }
    matchTimer.current = window.setTimeout(() => {
      httpService
        .get(API_QUOTATION_CUSTOMER_MATCH_URL, { params: { mobile: mobile || undefined, name: name || undefined } })
        .then((res) => {
          const found = unwrap(res);
          setMatches(Array.isArray(found) ? found : []);
        })
        .catch(() => setMatches([]));
    }, 600);
    return () => window.clearTimeout(matchTimer.current);
  }, [prospect.mobile, prospect.name, customer, matchDismissed]);

  const pickMatch = (match: Match) => {
    setCustomer({ value: match.id, label: match.name });
    setMatches([]);
  };

  const setLine = (key: number, patch: Partial<Line>) =>
    setLines((list) => list.map((line) => (line.key === key ? { ...line, ...patch } : line)));

  const moveLine = (index: number, by: number) =>
    setLines((list) => {
      const next = [...list];
      const target = index + by;
      if (target < 0 || target >= next.length) return list;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const subtotal = lines.reduce((sum, line) => sum + lineTotal(line), 0);
  const vatAmount = vatMode === 'percent' ? percentOf(subtotal, vat) : Number(vat) || 0;
  const discountAmount = discountMode === 'percent' ? percentOf(subtotal, discount) : Number(discount) || 0;
  const totals = quotationTotals(lines, discountAmount, vatAmount);

  const save = async (mode: 'draft' | 'sent' | 'print') => {
    if (saving) return;
    const items = lines.filter((line) => line.product_id);
    if (!customer && !prospect.name.trim()) {
      toast.error(t('quotation.needCustomer'));
      return;
    }
    if (!quotationDate) {
      toast.error(t('quotation.needDate'));
      return;
    }
    if (!items.length || items.some((line) => !(Number(line.qty) > 0))) {
      toast.error(t('quotation.needItems'));
      return;
    }
    if ((vatMode === 'percent' && Number(vat) > 100) || (discountMode === 'percent' && Number(discount) > 100)) {
      toast.error(t('quotation.percentOver'));
      return;
    }
    // Fixed or percent, neither amount may be more than the subtotal.
    if (
      (vatMode === 'fixed' && Number(vat) > subtotal + 0.005) ||
      (discountMode === 'fixed' && Number(discount) > subtotal + 0.005)
    ) {
      toast.error(t('quotation.overSubtotal'));
      return;
    }

    const body = {
      customer_id: customer?.value || null,
      prospect_name: customer ? null : prospect.name.trim() || null,
      prospect_mobile: customer ? null : prospect.mobile.trim() || null,
      prospect_address: customer ? null : prospect.address.trim() || null,
      quotation_date: iso(quotationDate),
      valid_until: iso(validUntil),
      // The server works the amount out again from the percent.
      discount: discountAmount,
      discount_percent: discountMode === 'percent' ? Number(discount) || 0 : null,
      vat: vatAmount,
      vat_percent: vatMode === 'percent' ? Number(vat) || 0 : null,
      terms,
      notes,
      // Save & Mark Sent sends it as Sent; the other two keep the status it has (Draft when new).
      ...(mode === 'sent' ? { status: 2 } : editing ? {} : { status: 1 }),
      items: items.map((line) => ({
        product_id: Number(line.product_id),
        description: line.description || null,
        qty: Number(line.qty) || 0,
        unit_id: line.unit_id ? Number(line.unit_id) : null,
        rate: Number(line.rate) || 0,
      })),
    };

    setSaving(mode);
    try {
      const saved = unwrap(
        await httpService.post(editing ? `${API_QUOTATION_UPDATE_URL}${id}` : API_QUOTATION_STORE_URL, body),
      );
      toast.success(t('quotation.saved', { no: quotationNo(saved) }));
      const target = saved?.id ?? id;
      if (target) navigate(`${routes.quotation_view.replace(':id', String(target))}${mode === 'print' ? '?print=1' : ''}`);
    } catch (error) {
      failToast(error, t('quotation.saveFailed'));
    } finally {
      setSaving('');
    }
  };

  if (editing && loaded && !isEditable(loaded.status)) {
    return <QuotationView notice={t('quotation.editRefused')} />;
  }

  // One totals-box row: label, Fixed/% choice, the value, and the worked-out amount when %.
  // Enter walks VAT type → VAT value → Discount type → Discount value → Save.
  const valueRow = (
    name: 'Vat' | 'Discount',
    label: string,
    mode: ValueMode,
    setMode: (mode: ValueMode) => void,
    value: string,
    setValue: (value: string) => void,
    amount: number,
    limit: number,
    nextId: string,
  ) => {
    // 100% of the subtotal is the most a percentage can be; a fixed amount is
    // held to the subtotal itself.
    const cap = mode === 'percent' ? 100 : Math.round(limit * 100) / 100;
    const over = Number(value) > cap + 0.005;

    return (
      <div className="py-1">
        <div className="flex items-center justify-between gap-2">
          <span className="shrink-0 whitespace-nowrap">{label}</span>
          <div className="flex min-w-0 items-center justify-end gap-1">
            <div className="w-24 min-w-0 shrink sm:w-36">
              <DropdownCommon
                id={`quotation${name}Type`}
                name={`${name.toLowerCase()}_type`}
                value={mode}
                onChange={(e) => setMode(e.target.value as ValueMode)}
                onKeyDown={(e) => handleInputKeyDown(e, `quotation${name}`)}
                data={[
                  { id: 'fixed', name: t('quotation.fixed') },
                  { id: 'percent', name: t('quotation.percent') },
                ]}
              />
            </div>
            <div className="w-24 min-w-0 shrink sm:w-28">
              <InputElement
                id={`quotation${name}`}
                name={name.toLowerCase()}
                type="number"
                min={0}
                max={cap}
                value={value}
                placeholder={mode === 'percent' ? '0 %' : '0.00'}
                className="text-right"
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={(e) => handleInputKeyDown(e, nextId)}
              />
            </div>
          </div>
        </div>
        {mode === 'percent' ? <div className="text-right text-xs text-[rgb(var(--c-text-muted))]">= {money(amount)}</div> : null}
        {over ? (
          <div role="alert" className="text-right text-xs text-danger">
            {t('quotation.overSubtotal')}
          </div>
        ) : null}
      </div>
    );
  };

  const th = 'px-2 py-2 font-medium whitespace-nowrap';
  const td = 'px-2 py-1.5 align-top';
  const section = 'rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3';

  return (
    <div className="pb-6">
      <HelmetTitle title={editing ? t('quotation.editTitle', { no: quotationNo(loaded) }) : t('quotation.newTitle')} />
      {loading ? <Loader /> : null}

      <div className="mb-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className={`${section} lg:col-span-2`}>
          <label className={`${FIELD_LABEL} mb-1 block text-sm`}>{t('quotation.customer')}</label>
          <div className="flex items-start gap-1">
            <div className="min-w-0 flex-1">
              <DdlMultiline
                id="quotationCustomer"
                name="customer"
                acType={'3'}
                placeholder={t('quotation.pickCustomer')}
                value={customer}
                onSelect={(option: any) => setCustomer(option?.value ? { value: option.value, label: option.label } : null)}
              />
            </div>
            {customer ? (
              <ButtonLoading variant="outline" onClick={() => setCustomer(null)} title={t('quotation.clearCustomer')} icon={<FiX className="text-lg" />} />
            ) : null}
          </div>

          {!customer && (
            <>
              <p className="mt-3 mb-1 text-xs text-[rgb(var(--c-text-muted))]">{t('quotation.prospectHint')}</p>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                <InputElement
                  id="prospectName"
                  name="prospect_name"
                  label={t('quotation.prospectName')}
                  value={prospect.name}
                  onChange={(e) => setProspect({ ...prospect, name: e.target.value })}
                />
                <InputElement
                  id="prospectMobile"
                  name="prospect_mobile"
                  label={t('quotation.prospectMobile')}
                  value={prospect.mobile}
                  inputMode="tel"
                  onChange={(e) => setProspect({ ...prospect, mobile: e.target.value })}
                />
                <InputElement
                  id="prospectAddress"
                  name="prospect_address"
                  label={t('quotation.prospectAddress')}
                  value={prospect.address}
                  onChange={(e) => setProspect({ ...prospect, address: e.target.value })}
                />
              </div>
              {matches.length > 0 && (
                <div className="mt-2 rounded-md border border-amber-400 bg-amber-50 p-2 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-100">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="font-medium">{t('quotation.matchTitle')}</span>
                    <ButtonLoading
                      size="sm"
                      variant="outline"
                      icon={<FiX className="text-sm" />}
                      label={t('quotation.matchKeepNew')}
                      onClick={() => setMatchDismissed(`${prospect.mobile.replace(/\D/g, '')}|${prospect.name.trim().toLowerCase()}`)}
                    />
                  </div>
                  <ul className="flex flex-col gap-1">
                    {matches.map((match) => (
                      <li key={match.id} className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <span className="font-medium">{match.name}</span>
                          {match.mobile ? ` · ${match.mobile}` : ''}
                          {match.address ? ` · ${match.address}` : ''}
                          {match.match ? (
                            <span className="ml-1 text-xs opacity-75">({t(`quotation.matchBy.${match.match}`, match.match)})</span>
                          ) : null}
                        </span>
                        <ButtonLoading size="sm" variant="primary" onClick={() => pickMatch(match)} label={t('quotation.matchUse')} icon={<FiCheck className="text-sm" />} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>

        <div className={`${section} grid grid-cols-1 gap-2`}>
          <InputDatePicker
            id="quotationDate"
            name="quotation_date"
            label={t('quotation.date')}
            selectedDate={quotationDate}
            setSelectedDate={setQuotationDate}
            setCurrentDate={() => undefined}
            className="w-full"
          />
          <InputDatePicker
            id="quotationValidUntil"
            name="valid_until"
            label={t('quotation.validUntil')}
            selectedDate={validUntil}
            setSelectedDate={setValidUntil}
            setCurrentDate={() => undefined}
            isClearable
            className="w-full"
          />
        </div>
      </div>

      <div className="mb-3 overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
        <table className="w-full min-w-[900px] text-sm text-left">
          <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
            <tr>
              <th className={th}>#</th>
              <th className={th}>{t('quotation.product')}</th>
              <th className={th}>{t('quotation.description')}</th>
              <th className={`${th} text-right`}>{t('quotation.qty')}</th>
              <th className={th}>{t('quotation.unit')}</th>
              <th className={`${th} text-right`}>{t('quotation.rate')}</th>
              <th className={`${th} text-right`}>{t('quotation.lineTotal')}</th>
              <th className={th} />
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => (
              <tr key={line.key} className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                <td className={`${td} pt-3`}>{index + 1}</td>
                <td className={`${td} min-w-[18rem] w-[40%]`}>
                  <ProductDropdown
                    id={`product-${line.key}`}
                    name="product"
                    // Enter walks Product → Description → Qty → Rate → Add Line → the new line's Product.
                    onKeyDown={(e) => handleInputKeyDown(e, `description-${line.key}`)}
                    value={line.product_id ? { value: line.product_id, label: line.product_name } : null}
                    onSelect={(option: any) =>
                      setLine(line.key, {
                        product_id: option?.value ? String(option.value) : '',
                        product_name: option?.label || '',
                        unit_name: option?.label_5 || '',
                        unit_id: '',
                        // The sales price fills an empty rate only; a typed rate stays.
                        ...(Number(line.rate) ? {} : { rate: option?.label_4 ? String(Number(option.label_4)) : '' }),
                      })
                    }
                  />
                </td>
                <td className={`${td} min-w-[14rem]`}>
                  <InputElement
                    id={`description-${line.key}`}
                    name="description"
                    value={line.description}
                    onChange={(e) => setLine(line.key, { description: e.target.value })}
                    onKeyDown={(e) => handleInputKeyDown(e, `qty-${line.key}`)}
                  />
                </td>
                <td className={`${td} w-24`}>
                  <InputElement
                    id={`qty-${line.key}`}
                    name="qty"
                    type="number"
                    min={0}
                    value={line.qty}
                    className="text-right"
                    onChange={(e) => setLine(line.key, { qty: e.target.value })}
                    onKeyDown={(e) => handleInputKeyDown(e, `rate-${line.key}`)}
                  />
                </td>
                <td className={`${td} pt-3 whitespace-nowrap`}>{line.unit_name || '-'}</td>
                <td className={`${td} w-28`}>
                  <InputElement
                    id={`rate-${line.key}`}
                    name="rate"
                    type="number"
                    min={0}
                    value={line.rate}
                    className="text-right"
                    onChange={(e) => setLine(line.key, { rate: e.target.value })}
                    onKeyDown={(e) => handleInputKeyDown(e, 'quotation-add-line')}
                  />
                </td>
                <td className={`${td} pt-3 text-right font-medium whitespace-nowrap`}>{money(lineTotal(line))}</td>
                <td className={`${td} whitespace-nowrap`}>
                  <div className="flex items-center gap-1">
                    <IconButton icon={<FiArrowUp className="h-4 w-4" />} className={ROW_ICON_CHIP} title={t('quotation.moveUp')} disabled={index === 0} onClick={() => moveLine(index, -1)} />
                    <IconButton
                      icon={<FiArrowDown className="h-4 w-4" />}
                      className={ROW_ICON_CHIP}
                      title={t('quotation.moveDown')}
                      disabled={index === lines.length - 1}
                      onClick={() => moveLine(index, 1)}
                    />
                    <IconButton
                      icon={<FiTrash2 className="h-4 w-4" />}
                      tone="danger"
                      className={ROW_ICON_CHIP}
                      title={t('quotation.removeLine')}
                      onClick={() => setLines((list) => (list.length > 1 ? list.filter((one) => one.key !== line.key) : [blankLine()]))}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="border-t border-[rgb(var(--c-border))] p-2">
          <ButtonLoading
            id="quotation-add-line"
            variant="outline"
            label={t('quotation.addLine')}
            icon={<FiPlus className="text-lg" />}
            onClick={() => {
              // One empty line is always there to type into; a second is refused
              // and the cursor goes to the one already waiting.
              const empty = lines.find((line) => !line.product_id);
              if (empty) {
                document.getElementById(`product-${empty.key}`)?.focus();
                return;
              }
              const next = blankLine();
              setLines((list) => [...list, next]);
              // The new line's product box takes the cursor, so Enter keeps the cycle going.
              window.setTimeout(() => document.getElementById(`product-${next.key}`)?.focus(), 100);
            }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className={`${section} grid grid-cols-1 gap-2`}>
          <label className={`${FIELD_LABEL} text-sm`} htmlFor="quotationTerms">
            {t('quotation.terms')}
          </label>
          <Textarea
            id="quotationTerms"
            rows={4}
            className={`${FIELD_TEXTAREA} w-full px-3 py-2 text-sm`}
            value={terms}
            onChange={(e) => setTerms(e.target.value)}
          />
          <label className={`${FIELD_LABEL} text-sm`} htmlFor="quotationNotes">
            {t('quotation.notes')}
          </label>
          <Textarea
            id="quotationNotes"
            rows={2}
            className={`${FIELD_TEXTAREA} w-full px-3 py-2 text-sm`}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className={`${section} text-sm`}>
          <div className="flex justify-between py-1">
            <span>{t('quotation.subtotal')}</span>
            <span>{money(totals.subtotal)}</span>
          </div>
          {valueRow('Vat', t('uiLabel.TDS / VAT'), vatMode, setVatMode, vat, setVat, vatAmount, subtotal, 'quotationDiscountType')}
          {valueRow('Discount', t('quotation.discount'), discountMode, setDiscountMode, discount, setDiscount, discountAmount, subtotal, 'quotationSave')}
          <div className="mt-1 flex justify-between border-t border-[rgb(var(--c-border))] pt-2 text-base font-semibold">
            <span>{t('quotation.total')}</span>
            <span>{money(totals.total)}</span>
          </div>

          {/* One line, never wrapping: small buttons, and the labels give way to icons on a narrow card. */}
          <div className="@container mt-4 flex flex-nowrap gap-1.5">
            <ButtonLoading
              id="quotationSave"
              onClick={() => void save('draft')}
              buttonLoading={saving === 'draft'}
              disabled={Boolean(saving) || loading}
              label={editing ? t('quotation.save') : t('quotation.saveDraft')}
              size="sm"
              responsiveLabel="sm"
              className="whitespace-nowrap mr-0"
              icon={<FiSave className="text-base" />}
            />
            {(!editing || Number(loaded?.status) === 1) && (
              <ButtonLoading
                onClick={() => void save('sent')}
                buttonLoading={saving === 'sent'}
                disabled={Boolean(saving) || loading}
                label={t('quotation.saveSent')}
                size="sm"
              responsiveLabel="sm"
              className="whitespace-nowrap mr-0"
                icon={<FiSend className="text-base" />}
              />
            )}
            <ButtonLoading
              onClick={() => void save('print')}
              buttonLoading={saving === 'print'}
              disabled={Boolean(saving) || loading}
              label={t('quotation.savePrint')}
              variant="primary"
              size="sm"
              responsiveLabel="sm"
              className="whitespace-nowrap mr-0"
              icon={<FiPrinter className="text-base" />}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default QuotationForm;
