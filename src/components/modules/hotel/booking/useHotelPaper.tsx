import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';

import httpService from '../../../services/httpService';
import DocumentPrint from '../../../utils/print-designer/DocumentPrint';
import type { DocumentData } from '../../../utils/print-designer/DocumentPrint';
import {
  PrintTemplate,
  asShiftBill,
  asWalkInBill,
  defaultTemplate,
  normalizeTemplate,
} from '../../../utils/print-designer/printTemplate';

/** Where this computer remembers the bill's letter size. */
const BILL_FONT_SIZE_KEY = 'hotel.folio.billFontSize';

/**
 * The hotel's bill and money receipt, sent to the browser's print preview.
 * Shared by the folio and the collection report, so both print one paper.
 * Render `hiddenPaper` somewhere on the screen.
 */
const useHotelPaper = () => {
  const { t } = useTranslation();

  /**
   * The paper waiting to go to the printer, and what it is called.
   *
   * ⚠️ Held in state rather than printed straight from the response, because
   * react-to-print copies what is in the DOM at the moment it is called -- so
   * the document has to be MOUNTED first and printed in the effect below.
   * Called in the same breath, it would print the previous paper, or nothing.
   */
  const [paper, setPaper] = useState<{
    template: PrintTemplate;
    data: DocumentData;
    title: string;
  } | null>(null);

  const [fetchingPaper, setFetchingPaper] = useState(false);
  const paperRef = useRef<HTMLDivElement>(null);

  /**
   * The letter size the bill and its money receipts print in, or '' for the
   * size each paper's layout already carries.
   *
   * Remembered on this computer, because it follows the printer on the desk
   * rather than the guest: a counter with a small thermal-ish printer wants it
   * bigger every time, and choosing it again for every bill is how it gets
   * forgotten. Not saved to the layout -- the designer still owns that, and one
   * desk's preference should not change every other desk's paper.
   */
  const [billFontSize, setBillFontSize] = useState<string>(() => {
    try {
      return window.localStorage.getItem(BILL_FONT_SIZE_KEY) ?? '';
    } catch {
      return '';
    }
  });

  const chooseBillFontSize = (value: string) => {
    setBillFontSize(value);
    try {
      if (value) window.localStorage.setItem(BILL_FONT_SIZE_KEY, value);
      else window.localStorage.removeItem(BILL_FONT_SIZE_KEY);
    } catch {
      // A browser that will not store it still prints in the size chosen now.
    }
  };

  const sendToPrinter = useReactToPrint({
    contentRef: paperRef,
    documentTitle: paper?.title ?? 'Hotel',
    // Unmounted afterwards. Left standing, a whole document would be re-drawn
    // on every keystroke in the charge form on a screen that re-renders often,
    // and there is nothing to draw between papers anyway.
    onAfterPrint: () => setPaper(null),
  });

  useEffect(() => {
    if (!paper) return undefined;
    // The wait is for the letterhead image, which PadPrinting loads rather
    // than renders inline -- printed sooner, the paper goes out headless.
    const timer = setTimeout(() => sendToPrinter(), 250);
    return () => clearTimeout(timer);
  }, [paper]);

  /**
   * Fetch one paper's facts and the branch's own layout, then print it.
   *
   * Both come back in the SAME call: the paper is printed with a guest standing
   * at the counter, and one that needs two round trips is one that opens late.
   *
   * A branch that never opened the designer has no layout, and null here means
   * the built-in default -- which is why this works on the day it ships,
   * without anybody setting anything up.
   */
  const printPaper = async (url: string, docType: any, title: string, walkIn = false) => {
    setFetchingPaper(true);

    try {
      const response = await httpService.get(url);
      const payload = response?.data?.data?.data ?? response?.data?.data ?? null;

      if (!payload) {
        toast.error(t('hotelUi.folio.paperFailed'));
        return;
      }

      const designed = payload.layout
        ? normalizeTemplate(payload.layout, docType)
        : defaultTemplate(docType);

      // The size picked beside Print Bill, over the layout's own -- for the
      // bill and for the money receipts printed from the payments table alike,
      // so the two papers a guest is handed match.
      const chosenSize = Number(billFontSize);
      const layout = chosenSize ? { ...designed, fontSize: chosenSize } : designed;

      setPaper({
        // ⚠️ A walk-in sale is billed on the hotel's own bill, and its stay
        // rows are taken off it here rather than in the designer. The branch
        // keeps ONE bill layout, customised however it likes; the meal simply
        // does not print the four questions -- check-in, check-out, nights,
        // room -- that a room's bill asks and a plate of food cannot answer.
        //
        // ⚠️ And a hall let by the shift alone loses its Nights line -- the
        // server says so (`by_shift`) and has already printed the dates the
        // shifts were held on rather than a room's departure-the-day-after.
        template:
          docType === 'hotel_bill' && walkIn
            ? asWalkInBill(layout)
            : docType === 'hotel_bill' && payload.basic?.by_shift
              ? asShiftBill(layout)
              : layout,
        data: {
          basic: payload.basic ?? null,
          products: payload.products ?? [],
          branch: payload.branch ?? null,
        },
        title,
      });
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hotelUi.folio.paperFailed'));
    } finally {
      setFetchingPaper(false);
    }
  };

  // Mounted only while a paper is on its way to the printer. It has to be
  // in the DOM for react-to-print to copy it, and it must not be seen on
  // screen -- the desk asked for paper, not for a preview.
  const hiddenPaper = (
    <div className="hidden">
      {paper ? (
        <DocumentPrint ref={paperRef} template={paper.template} data={paper.data} />
      ) : null}
    </div>
  );

  return { printPaper, fetchingPaper, billFontSize, chooseBillFontSize, hiddenPaper };
};

export default useHotelPaper;
