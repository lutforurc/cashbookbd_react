import React from 'react';
import { useTranslation } from 'react-i18next';
import { formatAppDate } from '../../../../utils/utils-functions/appDate';
import PadPrinting from '../../../../utils/utils-functions/PadPrinting';
import thousandSeparator from '../../../../utils/utils-functions/thousandSeparator';
import { chartDateTime } from '../../../../utils/utils-functions/formatDate';
import { formatMobile, useMobileFormat } from '../../../../utils/utils-functions/mobileFormat';
import PrintStyles from '../../../../utils/utils-functions/PrintStyles';
import PrintFooter from '../../../../utils/utils-functions/PrintFooter';

type CashVoucherMode = 'payment' | 'received';
type CashVoucherVariant = 'a4-portrait' | 'a4-landscape' | 'half-portrait' | 'half-landscape';

type Props = {
  data: any;
  fontSize?: number;
  mode: CashVoucherMode;
  variant: CashVoucherVariant;
};

const numberToWords = (num: number): string => {
  if (!num || num === 0) return 'Zero Taka Only';

  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
  const teens = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const convertBelowThousand = (n: number): string => {
    let str = '';

    if (n >= 100) {
      str += `${ones[Math.floor(n / 100)]} Hundred `;
      n %= 100;
    }

    if (n >= 10 && n < 20) {
      str += `${teens[n - 10]} `;
    } else {
      if (n >= 20) {
        str += `${tens[Math.floor(n / 10)]} `;
        n %= 10;
      }
      if (n > 0) str += `${ones[n]} `;
    }

    return str.trim();
  };

  let result = '';
  let n = num;

  if (n >= 10000000) {
    result += `${convertBelowThousand(Math.floor(n / 10000000))} Crore `;
    n %= 10000000;
  }
  if (n >= 100000) {
    result += `${convertBelowThousand(Math.floor(n / 100000))} Lakh `;
    n %= 100000;
  }
  if (n >= 1000) {
    result += `${convertBelowThousand(Math.floor(n / 1000))} Thousand `;
    n %= 1000;
  }
  if (n > 0) result += convertBelowThousand(n);

  return `${result.trim()} Taka Only`;
};

export const getCashVoucherData = (data: any, mode: CashVoucherMode) => {
  const accMastersRaw = data?.acc_transaction_master;
  const accMasters = Array.isArray(accMastersRaw)
    ? accMastersRaw
    : accMastersRaw
      ? [accMastersRaw]
      : [];

  const trxMaster = accMasters[0];
  const trxDetails = trxMaster?.acc_transaction_details ?? [];

  if (!trxDetails.length) {
    return { error: 'No payment data found' } as const;
  }

  // EVERY line on the side the voucher is about -- a payment's debits, a
  // receipt's credits. This took only the first, so a payment of a supplier
  // plus an exchange loss printed the supplier alone and a short total.
  const sideOf = (d: any) => Number(mode === 'payment' ? d.debit : d.credit);
  const entries = trxDetails.filter((d: any) => sideOf(d) > 0);

  if (!entries.length) {
    return { error: 'Invalid voucher structure' } as const;
  }

  const lines = entries.map((entry: any) => {
    const partyInfo = entry?.coa_l4?.cust_party_infos;
    const partyAddress =
      String(partyInfo?.manual_address ?? '').trim() ||
      String(entry?.coa_l4?.manual_address ?? '').trim() ||
      String(partyInfo?.address ?? '').trim() ||
      String(entry?.coa_l4?.address ?? '').trim();

    return {
      headOfAccount: entry?.coa_l4?.name ?? '',
      amount: sideOf(entry) || 0,
      remarks: entry?.remarks ?? '',
      address: partyAddress,
      mobile: partyInfo?.mobile ?? entry?.coa_l4?.mobile ?? '',
    };
  });

  // Where the money went from (payment) or landed (receipt). coa_l4 hides its
  // group, but the cash head is always coa4 17, so a money side without it is
  // a bank. A tiles branch's server says so itself (is_bank_voucher), and that
  // answer wins. ponytail: "no 17 = bank" holds for every 1-/2- voucher on the
  // local DB; send the level-3 id from the API if another head ever pays.
  const moneySide = trxDetails.filter((d: any) =>
    Number(mode === 'payment' ? d.credit : d.debit) > 0,
  );
  const isBankTitle = typeof data?.is_bank_voucher === 'boolean'
    ? data.is_bank_voucher
    : moneySide.length > 0 && !moneySide.some((d: any) => Number(d.coa4_id) === 17);

  return {
    lines,
    // Rounded: the lines are decimals, and 39999.60 + 411.56 is not 40411.16
    // in floating point.
    amount: Math.round(lines.reduce((sum: number, l: any) => sum + l.amount, 0) * 100) / 100,
    isBankTitle,
    orderNumber: data?.order_number ?? trxMaster?.order_number ?? trxMaster?.order_no ?? '',
    preparedBy: data?.user?.name ?? '',
    approvedBy: data?.approved_user?.name ?? data?.approved_by ?? '',
    // When it was approved, which the paper never said: the name stood alone
    // under "Approved By" while "Prepared by" carried its time to the second.
    // The server sends this only while the voucher is still approved.
    approvedAt: data?.approved_date ?? '',
    // Tiles and Sanitary only -- the server sends these off a tiles branch's
    // receipt and nothing else, so every other trade's paper is unchanged.
    // The shop's own bill number, which the system's vr_no does not replace.
    manualVoucherNo: String(data?.manual_voucher_no ?? '').trim(),
    // ⚠️ The client cannot work this out for itself: coa_l4 hides
    // acc_coa_level3_id, and voucher_type_id is 1 for a cash receipt and a
    // bank receipt alike -- both carry the 1- prefix. The server looks at the
    // head the money landed on and says so (ElectronicsSalesController). Only
    // the label changes; the number prints either way.
    isBankVoucher: data?.is_bank_voucher === true,
    // The money written off at collection. It sits in its own journal voucher,
    // so the amount above is the cash that actually came in.
    discount: Number(data?.discount) || 0,
  };
};

const variantConfig = {
  'a4-portrait': {
    pageSize: 'A4 portrait',
    pageMargin: '6mm 6mm 8mm 8mm',
    titleFsOffset: 6,
    titleMt: 'mt-3',
    titleMb: 'mb-4',
    tableRowHeight: '100px',
    amountWidth: 'w-40',
    signatureMt: 'mt-10',
    containerClass: '',
    textClass: 'text-xs',
  },
  'a4-landscape': {
    pageSize: 'A4 landscape',
    pageMargin: '6mm 8mm 8mm 8mm',
    titleFsOffset: 5,
    titleMt: 'mt-2',
    titleMb: 'mb-3',
    tableRowHeight: '74px',
    amountWidth: 'w-44',
    signatureMt: 'mt-8',
    containerClass: '',
    textClass: 'text-xs',
  },
  'half-portrait': {
    pageSize: '210mm 148.5mm',
    pageMargin: '4mm 5mm 5mm 5mm',
    titleFsOffset: 3,
    titleMt: 'mt-2',
    titleMb: 'mb-2',
    tableRowHeight: '52px',
    amountWidth: 'w-28',
    signatureMt: 'mt-4',
    containerClass: 'px-1 py-1',
    textClass: 'text-[10px]',
  },
  'half-landscape': {
    pageSize: '148.5mm 210mm',
    pageMargin: '5mm 6mm 6mm 6mm',
    titleFsOffset: 3,
    titleMt: 'mt-1',
    titleMb: 'mb-2',
    tableRowHeight: '60px',
    amountWidth: 'w-32',
    signatureMt: 'mt-5',
    containerClass: 'px-2 py-1',
    textClass: 'text-[10px]',
  },
} as const;

const CashVoucherPrintBase = React.forwardRef<HTMLDivElement, Props>(
  ({ data, fontSize = 10, mode, variant }, ref) => {
    // Read before the guard below returns, so the hook runs on every render.
    const mobileFormat = useMobileFormat();
    const { t } = useTranslation('common');
    const printData = getCashVoucherData(data, mode);

    if ('error' in printData) {
      return <div ref={ref}>{printData.error}</div>;
    }

    const config = variantConfig[variant];
    const fs = variant.startsWith('half') ? Math.max(fontSize - 1, 8.5) : fontSize;
    const title = mode === 'payment'
      ? (printData.isBankTitle ? t('cashVoucherPrint.bankPaymentTitle') : t('cashVoucherPrint.cashPaymentTitle'))
      : (printData.isBankTitle ? t('cashVoucherPrint.bankReceivedTitle') : t('cashVoucherPrint.cashReceivedTitle'));

    return (
      <div ref={ref} className="print-root text-gray-900">
        <PrintStyles />
        <style>{`
          @media print {
;
              margin: ${config.pageMargin};
            }
            .print-root {
              padding: 0 !important;
            }
          }
        `}</style>

        <div className={config.containerClass}>
          <PadPrinting />

          <h1
            className={`text-center font-bold uppercase ${config.titleMt} ${config.titleMb}`}
            style={{ fontSize: fs + config.titleFsOffset }}
          >
            {title}
          </h1>

          <div className={`flex justify-between mb-3 ${config.textClass}`}>
            <div>
              <b>{t('uiLabel.Voucher No')}:</b> {data?.vr_no}
              {/* The shop's own number, beside the system's -- never in place of
                  it. Tiles and Sanitary only. On a bank receipt it is the
                  bank's instrument number, and the paper says so. */}
              {printData.manualVoucherNo && (
                <>
                  &nbsp;&nbsp;
                  <b>
                    {printData.isBankVoucher ? 'Cheque / Instrument No:' : 'Manual Voucher No:'}
                  </b>{' '}
                  {printData.manualVoucherNo}
                </>
              )}
            </div>
            <div><b>{t('uiLabel.Date')}:</b> {formatAppDate(data?.vr_date) || data?.vr_date}</div>
          </div>

          <table className={`w-full border-collapse ${config.textClass}`}>
            <thead>
              <tr>
                <th className="border border-black px-2 py-1 text-left">
                  <div className={variant.startsWith('half') ? '' : 'ml-3'}>{t('uiLabel.Head of Account')}</div>
                </th>
                <th className={`border border-black px-2 py-1 text-right ${config.amountWidth}`}>
                  <div className="mr-2">{variant.startsWith('half') ? 'Amount' : 'Amount (Taka)'}</div>
                </th>
              </tr>
            </thead>
            <tbody>
              {/* One row per line. A single line keeps its tall row exactly as
                  before; several lines share the page, so each sizes to fit. */}
              {printData.lines.map((line: any, i: number) => (
              <tr key={i} style={printData.lines.length === 1 ? { height: config.tableRowHeight } : undefined}>
                <td className={`border border-black px-2 ${variant.startsWith('half') ? 'align-top' : 'align-middle'}${printData.lines.length === 1 ? '' : ' py-1'}`}>
                  <div className={variant.startsWith('half') ? 'pt-1' : 'ml-3'}>
                    {line.headOfAccount}
                    {line.address && <><br />{variant.startsWith('half') ? line.address : <span className="">{line.address}</span>}</>}
                    {String(line.mobile).length > 5 && <><br />{variant.startsWith('half') ? formatMobile(line.mobile, mobileFormat) : <span className="">{formatMobile(line.mobile, mobileFormat)}</span>}</>}
                    {line.remarks && <><br />{variant.startsWith('half') ? line.remarks : <span className="">{line.remarks}</span>}</>}
                    {/* The order is the voucher's, not a line's: once, on the first. */}
                    {i === 0 && printData.orderNumber && (
                      <>
                        <br />
                        {variant.startsWith('half') ? (
                          <>{t('trxUi.orderNo')}: {printData.orderNumber}</>
                        ) : (
                          <span className="">
                            {printData.orderNumber}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </td>
                <td className="border border-black px-2 text-right align-middle">
                  <div className="mr-2">{thousandSeparator(line.amount)}</div>
                </td>
              </tr>
              ))}
              {printData.discount > 0 ? (
                <>
                  {/* A discount was written off, so the paper says so: what was
                      owing, what came off, and what was actually handed over.
                      The amount in the row above is the cash, not the bill. */}
                  <tr>
                    <td className="border border-black px-2 py-1 text-right font-semibold">
                      <div className="mr-2">{t('uiLabel.Total Amount')}{variant.startsWith('half') ? '' : ' (Taka)'}</div>
                    </td>
                    <td className="border border-black px-2 py-1 text-right font-semibold">
                      <div className="mr-2">
                        {thousandSeparator(printData.amount + printData.discount)}
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-black px-2 py-1 text-right font-semibold">
                      <div className="mr-2">{t('invoiceUi2.lessDiscount')}</div>
                    </td>
                    <td className="border border-black px-2 py-1 text-right font-semibold">
                      <div className="mr-2">{thousandSeparator(printData.discount)}</div>
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-black px-2 py-1 text-right font-semibold">
                      <div className="mr-2">{mode === 'payment' ? 'Net Paid' : 'Net Received'}{variant.startsWith('half') ? '' : ' (Taka)'}</div>
                    </td>
                    <td className="border border-black px-2 py-1 text-right font-semibold">
                      <div className="mr-2">{thousandSeparator(printData.amount)}</div>
                    </td>
                  </tr>
                </>
              ) : (
                <tr>
                  <td className="border border-black px-2 py-1 text-right font-semibold">
                    <div className="mr-2">{t('uiLabel.Total Amount')}{variant.startsWith('half') ? '' : ' (Taka)'}</div>
                  </td>
                  <td className="border border-black px-2 py-1 text-right font-semibold">
                    <div className="mr-2">{thousandSeparator(printData.amount)}</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          <div className={`mt-3 ${config.textClass}`}>
            <b>{t('invoiceUi2.takaInWord')}:</b> {numberToWords(printData.amount)}
          </div>

          <div className={`${config.signatureMt} grid grid-cols-3 gap-6 ${config.textClass}`}>
            <div>
              <div className={`border-t border-black pt-1 text-center ${variant.startsWith('half') ? '' : 'w-40'}`}>{t('uiLabel.Received By')}</div>
            </div>
            <div className="text-center">
              <div className={`border-t border-black pt-1 ${variant.startsWith('half') ? '' : 'w-40 mx-auto'}`}>{t('invoiceUi2.preparedByLower')}</div>
              {printData.preparedBy && <div className={variant.startsWith('half') ? '' : 'mt-1'}>{printData.preparedBy}</div>}
              {data?.created_at && <div>{chartDateTime(data.created_at)}</div>}
            </div>
            <div className="text-center">
              <div className={`border-t border-black pt-1 ${variant.startsWith('half') ? '' : 'w-40 mx-auto'}`}>{t('invoiceUi2.approvedBy')}</div>
              {printData.approvedBy && <div className={variant.startsWith('half') ? '' : 'mt-1'}>{printData.approvedBy}</div>}
              {printData.approvedAt && <div>{chartDateTime(printData.approvedAt)}</div>}
            </div>
          </div>

          {!variant.startsWith('half') && (
            <div className="mt-4 text-xs text-gray-600">
             {t('invoiceUi2.systemGenerated')}
            </div>
          )}
        </div>
        <PrintFooter fixed />
      </div>
    );
  },
);

CashVoucherPrintBase.displayName = 'CashVoucherPrintBase';

export default CashVoucherPrintBase;
