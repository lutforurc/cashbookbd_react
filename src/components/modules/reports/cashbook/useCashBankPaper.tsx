import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useReactToPrint } from 'react-to-print';

import httpService from '../../../services/httpService';
import { API_PRINT_TEMPLATE_URL } from '../../../services/apiRoutes';
import DocumentPrint from '../../../utils/print-designer/DocumentPrint';
import type { DocumentData } from '../../../utils/print-designer/DocumentPrint';
import { normalizeTemplate } from '../../../utils/print-designer/printTemplate';
import type { DocType, PrintTemplate } from '../../../utils/print-designer/printTemplate';

/**
 * Print through the branch's saved Paper Layout for the cash and bank reports
 * (see papers/cashBankPapers.ts).
 *
 * ⚠️ NO SAVED LAYOUT = THE OLD PRINT. The layout is fetched at the click, and
 * every failure -- none saved, a server a patch behind, a dropped connection --
 * calls `fallback`, the screen's own sheet, exactly as before. Rows and Font
 * are the toolbar's, over the layout, as on the Ledger.
 */
export const useCashBankPaper = (docType: DocType, title: string) => {
  const branchId = useSelector((state: any) => state.settings?.data?.branch?.id);
  const [doc, setDoc] = useState<{ template: PrintTemplate; data: DocumentData } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const printDoc = useReactToPrint({ contentRef: ref, documentTitle: title, onAfterPrint: () => setDoc(null) });

  useEffect(() => {
    if (!doc) return undefined;
    // One commit after it is on the page, and a moment for the letterhead image.
    const timer = setTimeout(() => printDoc(), 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc]);

  const print = async (
    build: () => DocumentData,
    fallback: () => void,
    knobs: { rowsPerPage: number; fontSize: number },
  ) => {
    let layout: any = null;
    try {
      const response = await httpService.get(`${API_PRINT_TEMPLATE_URL}/${docType}`, { params: { branch_id: branchId } });
      layout = response?.data?.data?.data?.layout ?? null;
    } catch {
      layout = null;
    }
    if (!layout) {
      fallback();
      return;
    }
    const template = normalizeTemplate(layout, docType);
    setDoc({
      template: { ...template, rowsPerPage: Number(knobs.rowsPerPage) || 0, fontSize: Number(knobs.fontSize) || template.fontSize },
      data: build(),
    });
  };

  const node = doc ? (
    <div className="hidden">
      <DocumentPrint ref={ref} template={doc.template} data={doc.data} />
    </div>
  ) : null;

  return { print, node };
};
