import React, { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import PadPrinting from '../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../utils/utils-functions/PrintStyles';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { formatAppDate } from '../../utils/utils-functions/appDate';

/**
 * The credit note raised when the undelivered rest of a delivery-mode invoice
 * is cancelled. Same pad as the delivery slip; `data` is the cancellation as
 * the cancel-remaining print-data endpoint returns it (with invoice_no,
 * invoice_date and customer). Nothing is drawn while `data` is null.
 */
const CreditNotePrint = forwardRef<HTMLDivElement, { data: any }>(({ data }, ref) => {
  const { t } = useTranslation('common');

  if (!data) {
    return <div ref={ref} />;
  }

  const lines = Array.isArray(data.lines) ? data.lines : [];
  const customer = typeof data.customer === 'string' ? data.customer : data.customer?.name;
  const money = (value: any) => thousandSeparator(Number(value) || 0);

  return (
    <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
      <PrintStyles />

      <div className="print-page">
        <div style={{ fontSize: '1rem' }}>
          <PadPrinting />
        </div>

        <h1 className="mt-3 mb-4 text-center text-2xl font-bold uppercase">
          {t('delivery.cancelRemaining.printTitle')}
        </h1>

        <div className="mb-2 flex justify-between">
          <div>
            <div>
              <strong>{t('delivery.cancelRemaining.printVrNo')}</strong> {data.vr_no || '-'}
            </div>
            <div>
              <strong>{t('delivery.cancelRemaining.printDate')}</strong> {data.cancel_date ? formatAppDate(data.cancel_date) : '-'}
            </div>
          </div>
          <div className="text-right">
            <div>
              <strong>{t('delivery.cancelRemaining.printInvoice')}</strong> {data.invoice_no || '-'}
              {data.invoice_date ? ` (${formatAppDate(data.invoice_date)})` : ''}
            </div>
          </div>
        </div>

        <div className="mb-3">
          <div>
            <strong>{t('delivery.cancelRemaining.printCustomer')}</strong> {customer || '-'}
          </div>
          {data.reason ? (
            <div>
              <strong>{t('delivery.cancelRemaining.printReason')}</strong> {data.reason}
            </div>
          ) : null}
        </div>

        <table className="w-full border-collapse border border-black text-xs">
          <thead>
            <tr>
              <th className="border border-black w-[1%] whitespace-nowrap px-2 text-center">#</th>
              <th className="border border-black px-1 text-left">{t('delivery.col.product')}</th>
              <th className="border border-black px-1 text-right">{t('delivery.print.quantity')}</th>
              <th className="border border-black px-1 text-right">{t('delivery.cancelRemaining.rate')}</th>
              <th className="border border-black px-1 text-right">{t('delivery.cancelRemaining.amount')}</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line: any, index: number) => (
              <tr key={index}>
                <td className="border border-black w-[1%] whitespace-nowrap px-2 text-center">{index + 1}</td>
                <td className="border border-black px-1">{line.product_name || line.product_id}</td>
                <td className="border border-black px-1 text-right">{line.quantity}</td>
                <td className="border border-black px-1 text-right">{money(line.rate)}</td>
                <td className="border border-black px-1 text-right">{money(line.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4} className="border border-black px-1 text-right">{t('delivery.cancelRemaining.total')}</td>
              <td className="border border-black px-1 text-right">{money(data.total)}</td>
            </tr>
            <tr>
              <td colSpan={4} className="border border-black px-1 text-right">{t('delivery.cancelRemaining.discountShare')}</td>
              <td className="border border-black px-1 text-right">{money(data.discount)}</td>
            </tr>
            <tr className="font-bold">
              <td colSpan={4} className="border border-black px-1 text-right">{t('delivery.cancelRemaining.net')}</td>
              <td className="border border-black px-1 text-right">{money(data.net)}</td>
            </tr>
          </tfoot>
        </table>

        <div className="mt-3">{t('delivery.cancelRemaining.printNote')}</div>

        <div className="mt-10 flex justify-end">
          <div>{t('delivery.print.authorisedSign')}</div>
        </div>

        <PrintFooter />
      </div>
    </div>
  );
});

export default CreditNotePrint;
