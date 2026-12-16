import { ICON_BUTTON_QUIET, buttonClass } from '../../../../theme/buttonStyles';
﻿import React, { useEffect, useRef, useState } from 'react';
import { formatAppDate } from '../../../utils/utils-functions/appDate';
import { useReactToPrint } from 'react-to-print';
import { useTranslation } from 'react-i18next';
import { FiPrinter, FiX } from 'react-icons/fi';
import customerHttpService from '../../../services/customerHttpService';
import { API_CUSTOMER_VOUCHER_URL } from '../../../services/apiRoutes';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import PurchaseInvoicePrint from '../../vouchers/print_items/PurchaseInvoicePrint';
import ElectronicsSalesInvoicePrint from '../../invoices/sales/ElectronicsSalesInvoicePrint';
import { formatMobile, useMobileFormat } from '../../../utils/utils-functions/mobileFormat';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import { Button } from '../../../../pages/UiElements/CustomButtons';

type Props = {
  mtmId: number | string;
  onClose: () => void;
};

// Amount → English words (mirrors the admin cash-voucher print).
const numberToWords = (num: number): string => {
  if (!num || num === 0) return 'Zero Taka Only';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
  const teens = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const belowThousand = (n: number): string => {
    let str = '';
    if (n >= 100) { str += `${ones[Math.floor(n / 100)]} Hundred `; n %= 100; }
    if (n >= 10 && n < 20) { str += `${teens[n - 10]} `; }
    else { if (n >= 20) { str += `${tens[Math.floor(n / 10)]} `; n %= 10; } if (n > 0) str += `${ones[n]} `; }
    return str.trim();
  };
  let result = '';
  let n = Math.floor(num);
  if (n >= 10000000) { result += `${belowThousand(Math.floor(n / 10000000))} Crore `; n %= 10000000; }
  if (n >= 100000) { result += `${belowThousand(Math.floor(n / 100000))} Lakh `; n %= 100000; }
  if (n >= 1000) { result += `${belowThousand(Math.floor(n / 1000))} Thousand `; n %= 1000; }
  if (n > 0) result += belowThousand(n);
  return `${result.trim()} Taka Only`;
};

const nowStamp = () => {
  const d = new Date();
  const p = (x: number) => String(x).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

const fmtDateTime = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const p = (x: number) => String(x).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

const CustomerVoucherModal: React.FC<Props> = ({ mtmId, onClose }) => {
  const { t } = useTranslation();
  const mobileFormat = useMobileFormat();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const printRef = useRef<HTMLDivElement>(null);
  const invoice = data?.invoice;
  const isInvoice = Boolean(
    (invoice?.type === 'purchase' || invoice?.type === 'sales') && invoice?.data,
  );
  const invoiceTitle = invoice?.type === 'purchase' ? 'Purchase Invoice' : 'Sales Invoice';
  const invoiceTitleLabel = t(`uiLabel.${invoiceTitle}`);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: isInvoice
      ? `${invoiceTitle}-${data?.voucher?.vr_no || mtmId}`
      : data?.voucher?.vr_no
        ? `Voucher-${data.voucher.vr_no}`
        : 'Voucher',
  });

  useEffect(() => {
    setLoading(true);
    setError('');
    customerHttpService
      .get(`${API_CUSTOMER_VOUCHER_URL}${mtmId}`)
      .then((res) => setData(res.data?.data || null))
      .catch((err) => setError(err?.response?.data?.message || t('stockUi.customerDash.loadVoucherFailed')))
      .finally(() => setLoading(false));
  }, [mtmId]);

  const company = data?.company;
  const branch = data?.branch;
  const voucher = data?.voucher;
  const head = data?.head;
  const amount = Number(head?.amount || 0);

  return (
    <div className="fixed inset-0 z-1001 flex items-center justify-center bg-black/50 px-2 py-3 sm:px-3 sm:py-6" onClick={onClose}>
      <div className="w-full max-w-3xl bg-[rgb(var(--c-surface))] shadow-xl ring-1 ring-[rgb(var(--c-border))]" onClick={(e) => e.stopPropagation()}>
        {/* Toolbar (not printed) */}
        <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3">
          <h3 className="text-base font-semibold text-[rgb(var(--c-text))]">
            {isInvoice ? invoiceTitleLabel : t('uiLabel.Voucher')}
          </h3>
          <div className="flex items-center gap-2">
            <Button
              onClick={handlePrint}
              disabled={loading || !!error}
              className={buttonClass('primary', 'gap-1.5 px-4 text-sm')}
            >
              <FiPrinter /> {t('uiLabel.Print')}
            </Button>
            <Button
              onClick={onClose}
              className={`${ICON_BUTTON_QUIET} w-8 rounded-full`}
            >
              <FiX />
            </Button>
          </div>
        </div>

        {/* Sideways scroll as well: an invoice sheet can be wider than a phone,
            and it should pan rather than be clipped. */}
        <div className="max-h-[80vh] overflow-x-auto overflow-y-auto p-2 sm:p-3">
          {loading && <p className="py-8 text-center text-[rgb(var(--c-text-muted))]">{t('uiLabel.Loading...')}</p>}
          {error && <p className="py-8 text-center text-danger dark:text-rose-400">{error}</p>}

          {!loading && !error && isInvoice && (
            invoice.type === 'purchase' ? (
              <PurchaseInvoicePrint
                ref={printRef}
                data={invoice.data}
                rowsPerPage={12}
                fontSize={12}
              />
            ) : (
              <ElectronicsSalesInvoicePrint
                ref={printRef}
                data={invoice.data}
                rowsPerPage={12}
                fontSize={12}
              />
            )
          )}

          {!loading && !error && voucher && !isInvoice && (
            /* ===== Printable voucher (always light, like a real document) ===== */
            <div ref={printRef} className="bg-white p-4 text-[13px] text-gray-900 sm:p-6">
              <PrintStyles />
              <style>{`@media print {}`}</style>

              {/* Letterhead */}
              <div className="text-center">
                <h1 className="text-2xl font-bold uppercase">{company?.name}</h1>
                {company?.address && <div>{company.address}</div>}
                {company?.phone && <div>{formatMobile(company.phone, mobileFormat)}</div>}
              </div>
              <div className="mt-2 border-t-2 border-gray-900" />

              <div className="mt-1 flex justify-between text-xs">
                <div>
                  <div><b>{t('uiLabel.Branch')}:</b> {branch?.name}</div>
                  <div><b>{t('uiLabel.Address')}:</b> {branch?.address}</div>
                </div>
              </div>

              {/* Title */}
              <h2 className="my-4 text-center text-lg font-bold uppercase">{voucher.title}</h2>

              <div className="mb-3 flex justify-between">
                <div><b>{t('uiLabel.Voucher No')}:</b> {voucher.vr_no}</div>
                <div><b>{t('uiLabel.Date')}:</b> {formatAppDate(voucher.vr_date) || voucher.vr_date}</div>
              </div>

              {/* Head of account */}
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="border border-black px-2 py-1 text-left">{t('uiLabel.Head of Account')}</th>
                    <th className="w-40 border border-black px-2 py-1 text-right">{t('stockUi.customerDash.amountTaka')}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ height: '110px' }}>
                    <td className="border border-black px-2 align-top">
                      <div className="pt-1">
                        <div>{head?.head_of_account}</div>
                        {(head?.party_manual_address || head?.party_address) && (
                          <div>{head.party_manual_address || head.party_address}</div>
                        )}
                        {String(head?.party_mobile || '').length > 5 && <div>{formatMobile(head.party_mobile, mobileFormat)}</div>}
                        {head?.remarks && <div>{head.remarks}</div>}
                      </div>
                    </td>
                    <td className="border border-black px-2 text-right align-middle">{thousandSeparator(amount)}</td>
                  </tr>
                  <tr>
                    <td className="border border-black px-2 py-1 text-right font-semibold">{t('stockUi.customerDash.totalAmountTaka')}</td>
                    <td className="border border-black px-2 py-1 text-right font-semibold">{thousandSeparator(amount)}</td>
                  </tr>
                </tbody>
              </table>

              <div className="mt-3">
                <b>{t('stockUi.customerDash.takaInWord')}:</b> {numberToWords(amount)}
              </div>

              {/* Signatures */}
              <div className="mt-12 grid grid-cols-3 gap-6 text-xs">
                <div>
                  <div className="w-40 max-w-full border-t border-black pt-1 text-center">{t('uiLabel.Received By')}</div>
                </div>
                <div className="text-center">
                  <div className="mx-auto w-40 max-w-full border-t border-black pt-1">{t('stockUi.customerDash.preparedBy')}</div>
                  {voucher.prepared_by && <div className="mt-1">{voucher.prepared_by}</div>}
                  {voucher.created_at && <div>{fmtDateTime(voucher.created_at)}</div>}
                </div>
                <div className="text-center">
                  <div className="mx-auto w-40 max-w-full border-t border-black pt-1">{t('stockUi.customerDash.approvedBy')}</div>
                  {voucher.approved_by && <div className="mt-1">{voucher.approved_by}</div>}
                </div>
              </div>

              {/* Facts about the slip rather than about the payment, so they
                  sit together at the foot -- the print time used to be at the
                  top right, level with the voucher's own figures. This screen
                  draws its own footer and does not use PrintFooter, which is
                  why the line is written out here. */}
              <div className="mt-4 flex justify-between text-xs text-black">
                <span>{t('stockUi.customerDash.systemGenerated')}</span>
                <span>{t('stockUi.customerDash.printedAt', { time: nowStamp() })}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CustomerVoucherModal;
