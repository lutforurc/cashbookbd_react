import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiCheck, FiClock, FiUserPlus, FiX } from 'react-icons/fi';
import { SURFACE } from '../../../theme/surfaceStyles';
import { ButtonLoading, IconButton } from '../../../pages/UiElements/CustomButtons';
import httpService from '../../services/httpService';
import {
  API_QUOTATION_CUSTOMER_MATCH_URL,
  API_QUOTATION_SHOW_URL,
} from '../../services/apiRoutes';
import type { QuotationPrefill } from './useQuotationPrefill';

interface Candidate {
  id: number | string;
  name: string;
  mobile?: string;
  address?: string;
  match?: string;
  onQuotation?: boolean;
}

interface Props {
  isOpen: boolean;
  quotation: QuotationPrefill;
  onPick: (customer: { id: string; name: string }) => void;
  onAddNew: () => void;
  onClose: () => void;
}

/**
 * The accountant's check before a quotation becomes a sale: the customer the
 * quote names -- even one already on file, its mobile may have been wrong --
 * and the customers whose mobile or name match, to pick one or add a new one.
 */
const QuotationCustomerConfirm = ({ isOpen, quotation, onPick, onAddNew, onClose }: Props) => {
  const { t } = useTranslation('common');
  const [rows, setRows] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let live = true;

    const load = async () => {
      setLoading(true);
      let own: Candidate | null = null;
      if (quotation.customer_id) {
        try {
          const res: any = await httpService.get(API_QUOTATION_SHOW_URL + quotation.quotation_id);
          const c = res?.data?.data?.data?.customer;
          if (c?.id) own = { ...c, onQuotation: true };
        } catch {
          // The match list below still offers the customer by mobile or name.
        }
      }

      let matches: Candidate[] = [];
      try {
        const res: any = await httpService.get(API_QUOTATION_CUSTOMER_MATCH_URL, {
          params: {
            mobile: own?.mobile || quotation.prospect?.mobile || '',
            name: own?.name || quotation.prospect?.name || '',
          },
        });
        const list = res?.data?.data?.data;
        matches = Array.isArray(list) ? list : [];
      } catch {
        matches = [];
      }

      if (!live) return;
      setRows(
        own
          ? [own, ...matches.filter((m) => String(m.id) !== String(own?.id))]
          : matches,
      );
      setLoading(false);
    };

    void load();
    return () => {
      live = false;
    };
  }, [isOpen, quotation.quotation_id, quotation.customer_id]);

  if (!isOpen) return null;

  const prospect: NonNullable<QuotationPrefill['prospect']> = quotation.prospect || {};

  return (
    // One step under the quick-add customer window (z-1001), which opens on top.
    <div className="fixed inset-0 z-1000 flex items-center justify-center bg-black/50 px-3 py-6">
      <div className={`w-full max-w-lg rounded-sm ${SURFACE} shadow-xl`}>
        <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3">
          <h3 className="text-base font-semibold text-gray-900 dark:text-[rgb(var(--c-text))]">
            {t('quotationConvert.confirmTitle')}
          </h3>
          <IconButton icon={<FiX className="text-lg" />} title={t('quotationConvert.later')} onClick={onClose} />
        </div>

        <div className="p-4 text-sm">
          {!quotation.customer_id && (prospect.name || prospect.mobile) ? (
            <div className="mb-3 rounded-sm border border-[rgb(var(--c-border))] px-3 py-2">
              <div className="text-xs text-gray-500">{t('quotationConvert.prospect')}</div>
              <div className="font-medium">{prospect.name || '-'}</div>
              <div>{[prospect.mobile, prospect.address].filter(Boolean).join(' · ')}</div>
            </div>
          ) : null}

          <p className="mb-2">{t('quotationConvert.confirmHint')}</p>

          {loading ? <p className="text-xs text-gray-500">{t('quotationConvert.loading')}</p> : null}
          {!loading && rows.length === 0 ? (
            <p className="text-xs text-gray-500">{t('quotationConvert.noMatch')}</p>
          ) : null}

          <div className="max-h-72 overflow-y-auto">
            {rows.map((row) => (
              <div
                key={row.id}
                className="flex items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] py-2"
              >
                <div className="min-w-0">
                  <div className="font-medium">
                    {row.name}
                    {row.onQuotation ? (
                      <span className="ml-2 text-xs text-[rgb(var(--c-primary))]">
                        {t('quotationConvert.onQuotation')}
                      </span>
                    ) : row.match ? (
                      <span className="ml-2 text-xs text-gray-500">
                        {row.match === 'mobile'
                          ? t('quotationConvert.matchMobile')
                          : t('quotationConvert.matchName')}
                      </span>
                    ) : null}
                  </div>
                  <div className="text-xs text-gray-500">
                    {[row.mobile, row.address].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <ButtonLoading
                  size="sm"
                  onClick={() => onPick({ id: String(row.id), name: row.name })}
                  label={t('quotationConvert.select')}
                  icon={<FiCheck className="text-sm" />}
                  className="shrink-0"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-[rgb(var(--c-border))] px-4 py-3 sm:flex-row sm:justify-end">
          <ButtonLoading variant="outline" onClick={onClose} label={t('quotationConvert.later')} icon={<FiClock className="text-lg" />} />
          <ButtonLoading onClick={onAddNew} label={t('quotationConvert.addCustomer')} icon={<FiUserPlus className="text-lg" />} />
        </div>
      </div>
    </div>
  );
};

export default QuotationCustomerConfirm;
