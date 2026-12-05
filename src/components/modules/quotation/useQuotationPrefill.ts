import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import httpService from '../../services/httpService';
import { API_QUOTATION_PREFILL_URL } from '../../services/apiRoutes';

export interface QuotationPrefillItem {
  product_id: number;
  product_name: string;
  product_code?: string;
  unit_id?: number | null;
  unit_name?: string;
  description?: string | null;
  /** What is still left to invoice, not the quoted quantity. */
  qty: number | string;
  rate: number | string;
}

export interface QuotationPrefill {
  quotation_id: number;
  quotation_no: string;
  revision: number;
  is_expired: boolean;
  valid_until?: string | null;
  customer_id: number | null;
  prospect?: { name?: string; mobile?: string; address?: string } | null;
  /** The quote's one discount amount; sent only before its first invoice (0 after). */
  discount?: number | string;
  /** The quote's one VAT amount; sent only before its first invoice (0 after). */
  vat?: number | string;
  notes?: string | null;
  items: QuotationPrefillItem[];
}

/**
 * The quotation a sales form was opened to convert: `?quotation=<id>` in the
 * URL, read once from the server's prefill. Any sales form can call it; the
 * form decides how the lines land on its own table.
 */
const useQuotationPrefill = () => {
  const [searchParams] = useSearchParams();
  const quotationId = searchParams.get('quotation') || '';
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<QuotationPrefill | null>(null);

  useEffect(() => {
    if (!quotationId) {
      setData(null);
      setError('');
      return;
    }

    let live = true;
    setLoading(true);
    setError('');
    httpService
      .get(API_QUOTATION_PREFILL_URL + quotationId)
      .then((res: any) => {
        if (!live) return;
        if (res?.data?.success === false) {
          setError(res?.data?.message || 'Quotation could not be loaded.');
          return;
        }
        setData(res?.data?.data?.data ?? null);
      })
      .catch((err: any) => {
        if (live) setError(err?.response?.data?.message || 'Quotation could not be loaded.');
      })
      .finally(() => {
        if (live) setLoading(false);
      });

    return () => {
      live = false;
    };
  }, [quotationId]);

  return { quotationId, loading, error, data };
};

export default useQuotationPrefill;
