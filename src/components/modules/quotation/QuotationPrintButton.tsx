import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { useReactToPrint } from 'react-to-print';
import { FiPrinter } from 'react-icons/fi';
import { toast } from 'react-toastify';
import httpService from '../../services/httpService';
import { API_PRINT_TEMPLATE_URL, API_QUOTATION_SHOW_URL } from '../../services/apiRoutes';
import { Button, IconButton } from '../../../pages/UiElements/CustomButtons';
import DocumentPrint from '../../utils/print-designer/DocumentPrint';
import type { DocumentData } from '../../utils/print-designer/DocumentPrint';
import { defaultTemplate, normalizeTemplate } from '../../utils/print-designer/printTemplate';
import type { PrintTemplate } from '../../utils/print-designer/printTemplate';
import { toQuotationDocumentData } from './quotationDocument';

/**
 * Prints one quotation on the branch's own 'quotation' paper -- the same way the
 * Orders screen prints an order: the voucher and the saved layout are fetched at
 * the click, the sheet is drawn hidden, then printed. No saved layout (or a
 * server a patch behind) prints the built-in default layout.
 */
export default function QuotationPrintButton({ id, label, className }: { id: number; label?: string; className?: string }) {
  const { t } = useTranslation('common');
  const settings = useSelector((state: any) => state.settings);
  const printRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);
  const [sheet, setSheet] = useState<{ template: PrintTemplate; data: DocumentData; title: string } | null>(null);

  const print = useReactToPrint({
    contentRef: printRef,
    documentTitle: sheet?.title || 'Quotation',
    onAfterPrint: () => setSheet(null),
  });

  // Printed once the hidden sheet is on the page, not in the click handler.
  useEffect(() => {
    if (!sheet) return;
    const timer = window.setTimeout(() => print(), 0);
    return () => window.clearTimeout(timer);
  }, [sheet, print]);

  const handleClick = async () => {
    setLoading(true);
    try {
      const response = await httpService.get(`${API_QUOTATION_SHOW_URL}${id}`);
      const payload = response?.data?.data?.data ?? null;
      if (!payload) throw new Error('Quotation not found');

      let template = defaultTemplate('quotation');
      try {
        const layoutResponse = await httpService.get(`${API_PRINT_TEMPLATE_URL}/quotation`, {
          params: { branch_id: payload?.branch_id ?? settings?.data?.branch?.id },
        });
        const layout = layoutResponse?.data?.data?.data?.layout ?? null;
        if (layout) template = normalizeTemplate(layout, 'quotation');
      } catch {
        // No layout saved, or the server does not know the paper yet: the default prints.
      }

      setSheet({ template, data: toQuotationDocumentData(payload), title: payload?.quotation_no || 'Quotation' });
    } catch (error) {
      console.error(error);
      toast.error(t('quotationPrint.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  const title = label || t('quotationPrint.print');

  return (
    <>
      {label ? (
        <Button type="button" variant="primary" onClick={() => void handleClick()} disabled={loading} title={title} className="inline-flex items-center gap-1 px-3">
          <FiPrinter className="h-4 w-4" />
          {label}
        </Button>
      ) : (
        <IconButton
          icon={<FiPrinter className="h-5 w-5" />}
          onClick={() => void handleClick()}
          title={title}
          tone="primary"
          disabled={loading}
          className={className}
        />
      )}
      {sheet ? (
        <div className="hidden">
          <DocumentPrint ref={printRef} template={sheet.template} data={sheet.data} />
        </div>
      ) : null}
    </>
  );
}
