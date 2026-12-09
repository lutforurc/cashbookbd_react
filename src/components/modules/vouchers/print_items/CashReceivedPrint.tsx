import React from 'react';
import { useSelector } from 'react-redux';
import getPrintPaperKey, { PrintPaperKey } from '../../../utils/utils-functions/printPaperSizeSelector';
import CashReceivedPrintA4Portrait from './cash_received/CashReceivedPrintA4Portrait';
import CashReceivedPrintA4Landscape from './cash_received/CashReceivedPrintA4Landscape';
import CashReceivedPrintHalfPortrait from './cash_received/CashReceivedPrintHalfPortrait';
import CashReceivedPrintHalfLandscape from './cash_received/CashReceivedPrintHalfLandscape';
import { useTranslation } from 'react-i18next';
import DocumentPrint from '../../../utils/print-designer/DocumentPrint';
import { normalizeTemplate } from '../../../utils/print-designer/printTemplate';
import { toCashReceivedDocumentData } from '../../../utils/print-designer/papers/cashReceivedPaper';
import { getCashVoucherData } from './cash_voucher/CashVoucherPrintBase';
import { formatAppDate } from '../../../utils/utils-functions/appDate';
import { chartDateTime } from '../../../utils/utils-functions/formatDate';
import { formatMobile, useMobileFormat } from '../../../utils/utils-functions/mobileFormat';

type Props = {
  data: any;
  fontSize?: number;
};

const componentMap: Record<PrintPaperKey, React.ForwardRefExoticComponent<any>> = {
  'a4-portrait': CashReceivedPrintA4Portrait,
  'a4-landscape': CashReceivedPrintA4Landscape,
  'half-portrait': CashReceivedPrintHalfPortrait,
  'half-landscape': CashReceivedPrintHalfLandscape,
};

const CashReceivedPrint = React.forwardRef<HTMLDivElement, Props>((props, ref) => {
  const settings = useSelector((state: any) => state.settings);
  const paperKey = getPrintPaperKey(settings?.data?.branch?.paper_size);
  const SelectedComponent = componentMap[paperKey];
  const { t } = useTranslation('common');
  const mobileFormat = useMobileFormat();

  // The branch's saved Paper Layout, bundled into the print payload by the
  // server; none saved = the paper below, exactly as before.
  const savedLayout = props.data?.cash_received_print_layout;
  const voucher = savedLayout ? getCashVoucherData(props.data, 'received') : null;
  if (savedLayout && voucher && !('error' in voucher)) {
    const documentData = toCashReceivedDocumentData(props.data, voucher, {
      date: (d) => formatAppDate(d) || d || '',
      dateTime: (d) => String(chartDateTime(d) ?? ''),
      mobile: (m) => formatMobile(m, mobileFormat),
      title: voucher.isBankTitle ? t('cashVoucherPrint.bankReceivedTitle') : t('cashVoucherPrint.cashReceivedTitle'),
    });
    return <DocumentPrint ref={ref} template={normalizeTemplate(savedLayout, 'cash_received')} data={documentData} />;
  }

  return <SelectedComponent ref={ref} {...props} />;
});

CashReceivedPrint.displayName = 'CashReceivedPrint';

export default CashReceivedPrint;
