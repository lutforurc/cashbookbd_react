import { useTranslation } from 'react-i18next';
import React, { forwardRef } from 'react';
import dayjs from 'dayjs';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';

type Props = {
  data: any;
  fontSize?: number;
};

/**
 * The Asset & Inventory Purchase bill -- chairs, meat, soap -- as a paper.
 *
 * ⚠️ NOT THE PURCHASE INVOICE. That paper reads `purchase_master`, which this
 * screen never writes; its lines are `item_purchase_lines`, sent beside the
 * voucher by the same `salesPrintData` fetch every other paper uses. The
 * registry picks this paper when those lines are present.
 *
 * "Paid from" is the voucher's credit leg -- Cash, the bank, or the supplier on
 * a credit bill -- read off the ledger rather than carried separately, so the
 * paper cannot disagree with what was posted.
 */
const ItemPurchasePrint = forwardRef<HTMLDivElement, Props>(({ data, fontSize = 11 }, ref) => {
  const { t } = useTranslation();
  const lines: any[] = Array.isArray(data?.item_purchase_lines) ? data.item_purchase_lines : [];

  if (!lines.length) {
    return <div ref={ref}>{t('invoiceUi2.noBillData')}</div>;
  }

  const masters = data?.acc_transaction_master;
  const master = Array.isArray(masters) ? masters[0] : masters;
  const legs: any[] = Array.isArray(master?.acc_transaction_details) ? master.acc_transaction_details : [];
  const paidFrom = legs
    .filter((leg: any) => Number(leg?.credit) > 0)
    .map((leg: any) => leg?.coa_l4?.name)
    .filter(Boolean)
    .join(', ');

  const total = lines.reduce((sum, line) => sum + (Number(line.amount) || 0), 0);
  // Bought out of an employee's purchase advance: a 9- like a credit bill, but
  // nobody is owed -- the paper names the employee and the shop instead.
  const advance = data?.purchase_advance ?? null;
  const isCredit = !advance && String(data?.vr_no ?? '').startsWith('9-');

  const preparedBy = data?.user?.name ?? '';
  const approvedBy = data?.approved_user?.name ?? '';
  const approvedAt = data?.approved_date ?? '';

  return (
    <div ref={ref} className="print-root bg-white p-6 text-gray-900" style={{ fontSize }}>
      <PrintStyles />
      <PadPrinting />

      <h1 className="my-4 text-center font-bold uppercase" style={{ fontSize: fontSize + 6 }}>
        {advance ? 'Purchase from Employee Advance' : isCredit ? 'Credit Purchase' : 'Purchase Voucher'}
      </h1>

      <div className="mb-3 grid grid-cols-2 gap-1">
        <div>
          <b>{t('uiLabel.Voucher No')}:</b> {data?.vr_no || '-'}
        </div>
        <div className="text-right">
          <b>{t('uiLabel.Date')}:</b> {data?.vr_date ? dayjs(data.vr_date).format(appDayjsFormat()) : '-'}
        </div>
        <div>
          {advance ? (
            <>
              <b>{t('invoiceUi2.boughtBy')}:</b> {advance.employee || '-'}
            </>
          ) : (
            <>
              <b>{isCredit ? 'Supplier' : 'Paid from'}:</b> {paidFrom || '-'}
            </>
          )}
        </div>
        <div className="text-right">
          {advance?.bought_from ? (
            <>
              <b>{t('uiLabel.Bought from')}:</b> {advance.bought_from}
            </>
          ) : data?.manual_voucher_no ? (
            <>
              <b>{t('uiLabel.Cheque No')}:</b> {data.manual_voucher_no}
            </>
          ) : null}
        </div>
      </div>

      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className="w-[1%] whitespace-nowrap border border-black px-2 py-1 text-center">#</th>
            <th className="border border-black px-2 py-1 text-left">{t('uiLabel.Item')}</th>
            <th className="border border-black px-2 py-1 text-left">{t('uiLabel.Head of Account')}</th>
            <th className="w-24 border border-black px-2 py-1 text-right">{t('uiLabel.Quantity')}</th>
            <th className="w-24 border border-black px-2 py-1 text-right">{t('uiLabel.Rate')}</th>
            <th className="w-28 border border-black px-2 py-1 text-right">{t('invoiceUi2.amountTaka')}</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line, index) => (
            <tr key={line.id ?? index}>
              <td className="w-[1%] whitespace-nowrap border border-black px-2 py-1 text-center">{index + 1}</td>
              <td className="border border-black px-2 py-1">{line.item_name ?? ''}</td>
              <td className="border border-black px-2 py-1">{line.head_name ?? ''}</td>
              <td className="border border-black px-2 py-1 text-right">
                {Number(line.quantity)} {line.unit_name ?? ''}
              </td>
              <td className="border border-black px-2 py-1 text-right">
                {thousandSeparator(Number(line.rate) || 0)}
              </td>
              <td className="border border-black px-2 py-1 text-right">
                {thousandSeparator(Number(line.amount) || 0)}
              </td>
            </tr>
          ))}

          <tr>
            <td colSpan={5} className="border border-black px-2 py-1 text-right font-semibold">
             {t('uiLabel.Total')}
            </td>
            <td className="border border-black px-2 py-1 text-right font-semibold">
              {thousandSeparator(total)}
            </td>
          </tr>
        </tbody>
      </table>

      {master?.note ? (
        <div className="mt-2">
          <b>{t('uiLabel.Note')}:</b> {master.note}
        </div>
      ) : null}

      <div className="mt-16 grid grid-cols-2 gap-x-8 text-xs">
        <div className="text-center">
          <div className="mx-auto w-40 border-t border-black pt-1">{t('invoiceUi2.preparedBy')}</div>
          {preparedBy && <div className="mt-1">{preparedBy}</div>}
          {data?.created_at && <div>{dayjs(data.created_at).format(`${appDayjsFormat()} hh:mm A`)}</div>}
        </div>
        <div className="text-center">
          <div className="mx-auto w-40 border-t border-black pt-1">{t('invoiceUi2.authorizedBy')}</div>
          {approvedBy && <div className="mt-1">{approvedBy}</div>}
          {approvedBy && approvedAt && <div>{dayjs(approvedAt).format(`${appDayjsFormat()} hh:mm A`)}</div>}
        </div>
      </div>

      <PrintFooter fixed />
    </div>
  );
});

ItemPurchasePrint.displayName = 'ItemPurchasePrint';

export default ItemPurchasePrint;
