import { useEffect, useRef, useState } from 'react';
import { useReactToPrint } from 'react-to-print';
import httpService from '../../services/httpService';
import { API_PRINT_TEMPLATE_URL } from '../../services/apiRoutes';
import DocumentPrint from './DocumentPrint';
import type { DocumentData } from './DocumentPrint';
import { normalizeTemplate } from './printTemplate';
import type { DocType, PrintTemplate } from './printTemplate';

/**
 * A report's Print through the branch's saved Paper Layout for `docType`.
 *
 * Where no layout is saved -- or it cannot be fetched (server behind,
 * connection dropped) -- `fallback` runs: the report's own print, unchanged.
 * Rows and Font, where the screen has them, are the toolbar's, over the layout.
 * The same shape as CustomerSupplier / DueList, written once for the reports
 * that share it. Render `paper` anywhere on the screen.
 */
export const useSavedPaper = (docType: DocType, documentTitle: string) => {
  const [doc, setDoc] = useState<{ template: PrintTemplate; data: DocumentData } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const printDoc = useReactToPrint({
    contentRef: ref,
    documentTitle,
    onAfterPrint: () => setDoc(null),
  });

  // Printed once it is on the page; the short wait is for the letterhead image.
  useEffect(() => {
    if (!doc) return undefined;
    const timer = setTimeout(() => printDoc(), 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc]);

  const printPaper = async (options: {
    build: () => DocumentData;
    fallback: () => void;
    accept?: (template: PrintTemplate) => boolean;
    branchId?: number | string | null;
    rowsPerPage?: number;
    fontSize?: number;
  }) => {
    let layout: any = null;
    try {
      const response = await httpService.get(
        `${API_PRINT_TEMPLATE_URL}/${docType}`,
        options.branchId ? { params: { branch_id: options.branchId } } : undefined,
      );
      layout = response?.data?.data?.data?.layout ?? null;
    } catch {
      layout = null;
    }

    if (!layout) {
      options.fallback();
      return;
    }

    const template = normalizeTemplate(layout, docType);
    // A report with tabs: a layout made for another tab prints the old sheet.
    if (options.accept && !options.accept(template)) {
      options.fallback();
      return;
    }
    if (options.rowsPerPage !== undefined) template.rowsPerPage = Number(options.rowsPerPage) || 0;
    if (options.fontSize !== undefined) template.fontSize = Number(options.fontSize) || template.fontSize;

    setDoc({ template, data: options.build() });
  };

  const paper = doc ? (
    <div className="hidden">
      <DocumentPrint ref={ref} template={doc.template} data={doc.data} />
    </div>
  ) : null;

  return { printPaper, paper };
};
