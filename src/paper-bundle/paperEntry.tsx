/**
 * The voucher papers, packed for the Android app's voucher popup.
 *
 * The app has no print system: it shows a voucher in a closable popup, and the
 * owner wants that popup to look like the paper the web prints -- the branch's
 * saved Paper Layout, or the default one. So this entry draws the SAME print
 * components VoucherPrintRegistry hides and prints, from the SAME payloads the
 * app already fetches, into a WebView page. Nothing here prints.
 *
 * Built only by `npx vite build --config vite.paper.config.ts`; the web app
 * never imports this file, so nothing in the web changes.
 *
 * window.CashbookPaper.render({ kind, data, settings, language }):
 *   kind      sales | purchase | item_purchase | sales_return | purchase_return
 *             | cash_received | cash_payment | journal | product_in
 *             | product_out | delivery | credit_note
 *             | document | quotation | installment_statement
 *   data      the endpoint's payload, exactly as the registry receives it.
 *             document: {docType, layout?, basic, products, branch,
 *               installments?, order_items?, variant?: walk_in | shift}
 *               -- what the hotel paper endpoints answer, plus their docType.
 *             quotation: {quotation: <quotation/show payload>, layout?}
 *             installment_statement: {rows, customerName, customerId,
 *               customerAddress, unitNo, parkingNo, saleDate, layout?,
 *               fontSize?} -- buildStatementPlan's input.
 *             A missing layout means the branch saved none: the default.
 *   settings  the get-settings payload (the store's settings.data): the
 *             letterhead, the reader's name in the footer, number formats
 *   language  'en' | 'bn' | ...
 */
import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import '../theme/tokens.css';
import '../css/style.css';
import i18n from '../i18n';
import ElectronicsSalesInvoicePrint from '../components/modules/invoices/sales/ElectronicsSalesInvoicePrint';
import PurchaseInvoicePrint from '../components/modules/vouchers/print_items/PurchaseInvoicePrint';
import CashPaymentPrint from '../components/modules/vouchers/print_items/CashPaymentPrint';
import CashReceivedPrint from '../components/modules/vouchers/print_items/CashReceivedPrint';
import ReturnPrint from '../components/modules/vouchers/print_items/ReturnPrint';
import JournalVoucherPrint from '../components/modules/vouchers/print_items/JournalVoucherPrint';
import ItemPurchasePrint from '../components/modules/vouchers/print_items/ItemPurchasePrint';
import ProductInSlipPrint from '../components/modules/product-in/ProductInSlipPrint';
import ProductOutSlipPrint from '../components/modules/product-out/ProductOutSlipPrint';
import DeliveryPrint from '../components/modules/delivery/DeliveryPrint';
import CreditNotePrint from '../components/modules/delivery/CreditNotePrint';
import DocumentPrint from '../components/utils/print-designer/DocumentPrint';
import {
  asShiftBill,
  asWalkInBill,
  defaultTemplate,
  normalizeTemplate,
} from '../components/utils/print-designer/printTemplate';
import { toQuotationDocumentData } from '../components/modules/quotation/quotationDocument';
import { buildStatementPlan } from '../components/modules/real-estate/installments/installmentStatement';
import InstallmentStatementPrint from '../components/modules/real-estate/installments/InstallmentStatementPrint';
import { toInstallmentStatementData } from '../components/utils/print-designer/papers/realEstatePapers';

/** The saved layout for docType, else the default -- as every designed paper picks it. */
const templateFor = (layout: any, docType: any) =>
  layout ? normalizeTemplate(layout, docType) : defaultTemplate(docType);

type RenderArgs = { kind: string; data: any; settings?: any; language?: string };

const FONT_SIZE = 12;
const ROWS_PER_PAGE = 100000;

function Paper({ kind, data }: { kind: string; data: any }) {
  switch (kind) {
    case 'sales':
      return <ElectronicsSalesInvoicePrint data={data} rowsPerPage={ROWS_PER_PAGE} fontSize={FONT_SIZE} />;
    case 'purchase':
      return <PurchaseInvoicePrint data={data} rowsPerPage={ROWS_PER_PAGE} fontSize={FONT_SIZE} />;
    case 'item_purchase':
      return <ItemPurchasePrint data={data} fontSize={FONT_SIZE} />;
    case 'sales_return':
      return <ReturnPrint kind="sales_return" data={data} rowsPerPage={ROWS_PER_PAGE} fontSize={FONT_SIZE} />;
    case 'purchase_return':
      return <ReturnPrint kind="purchase_return" data={data} rowsPerPage={ROWS_PER_PAGE} fontSize={FONT_SIZE} />;
    case 'cash_received':
      return <CashReceivedPrint data={data} fontSize={FONT_SIZE} />;
    case 'cash_payment':
      return <CashPaymentPrint data={data} fontSize={FONT_SIZE} />;
    case 'journal':
      return <JournalVoucherPrint data={data} fontSize={FONT_SIZE} />;
    case 'product_in':
      return <ProductInSlipPrint data={data} />;
    case 'product_out':
      return <ProductOutSlipPrint data={data} />;
    case 'delivery':
      return <DeliveryPrint data={data} />;
    case 'credit_note':
      return <CreditNotePrint data={data} />;
    case 'document': {
      // useHotelPaper: walk-in and by-shift bills reshape the same layout.
      const designed = templateFor(data?.layout, data?.docType);
      const template =
        data?.docType === 'hotel_bill' && data?.variant === 'walk_in'
          ? asWalkInBill(designed)
          : data?.docType === 'hotel_bill' && (data?.variant === 'shift' || data?.basic?.by_shift)
            ? asShiftBill(designed)
            : designed;
      return (
        <DocumentPrint
          template={template}
          data={{
            basic: data?.basic ?? null,
            products: data?.products ?? [],
            installments: data?.installments ?? null,
            order_items: data?.order_items ?? null,
            branch: data?.branch ?? null,
          }}
        />
      );
    }
    case 'quotation':
      // QuotationPrintButton.
      return (
        <DocumentPrint
          template={templateFor(data?.layout, 'quotation')}
          data={toQuotationDocumentData(data?.quotation ?? data)}
        />
      );
    case 'installment_statement': {
      // RealEstateInstallmentCreate.startPrintStatement: the designed paper
      // when the branch saved one, else the statement's own sheet.
      const plan = buildStatementPlan(data ?? { rows: [] });
      return data?.layout ? (
        <DocumentPrint
          template={normalizeTemplate(data.layout, 'installment_statement')}
          data={toInstallmentStatementData({ plan, planIndex: 1, planCount: 1 })}
        />
      ) : (
        <InstallmentStatementPrint plans={[plan]} fontSize={Number(data?.fontSize) || 8} />
      );
    }
    default:
      return <div>Unknown paper: {kind}</div>;
  }
}

/** A paper that throws shows a line rather than a blank page; the app keeps its own popup underneath. */
class Guard extends React.Component<{ children: React.ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: any) {
    return { error: String(e?.message ?? e) };
  }
  componentDidCatch(e: any) {
    (window as any).CashbookPaperHost?.failed?.(String(e?.message ?? e));
  }
  render() {
    return this.state.error ? <div style={{ padding: 16, color: '#b91c1c' }}>{this.state.error}</div> : this.props.children;
  }
}

let root: Root | null = null;

function render({ kind, data, settings, language }: RenderArgs) {
  const el = document.getElementById('paper');
  if (!el) return;
  if (language) void i18n.changeLanguage(language);
  // The papers read only settings.data from the store (letterhead, reader, formats).
  const store = configureStore({
    reducer: { settings: (s: any = { data: settings ?? {} }) => s },
  });
  root ??= createRoot(el);
  root.render(
    <Provider store={store}>
      <Guard>
        <Paper kind={kind} data={data} />
      </Guard>
    </Provider>,
  );
  // Tell the app the page has drawn, so it can drop its spinner.
  setTimeout(() => (window as any).CashbookPaperHost?.rendered?.(), 50);
}

(window as any).CashbookPaper = { render };
