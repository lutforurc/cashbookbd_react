import React, { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import PadPrinting from '../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../utils/utils-functions/PrintStyles';
import LineMeasurementCell from '../../utils/utils-functions/LineMeasurement';

/**
 * The delivery slip, printed from the browser.
 *
 * ⚠️ IT IS HEADED BY THE SAME PAD THE CASH BOOK IS. The paper goes out under
 * the branch's own letterhead -- company at the top, then the branch the goods
 * left -- rather than a bare title on a blank sheet, so a challan filed beside
 * a cash book carries the same masthead. PadPrinting, PrintStyles and
 * PrintFooter are the shared pieces that draw it; this screen adds only the
 * challan's own heading and figures.
 *
 * The layout stays a plain built-in one -- the branch's saved "Delivery
 * Challan" template is fetched with the data (print-data returns `layout`) and
 * can be drawn the same way the invoice paper is, later. What matters on the
 * paper is the number it went out under, the date, and the quantities --
 * including a partial trip.
 */
const DeliveryPrint = forwardRef<HTMLDivElement, { data: any }>(({ data }, ref) => {
  const { t } = useTranslation('common');
  const delivery = data?.delivery;
  const voucher = data?.voucher;
  const lines = delivery?.details || [];
  // The customer and the bill the goods went out against. Read off the
  // delivery first (find() carries them), then the envelope; '-' on an API
  // that sends neither yet.
  const customerName = delivery?.customer?.name || data?.customer?.name || '-';
  const invoiceNo = delivery?.invoice_no || data?.invoice_no || '';

  /**
   * The quantity that actually left on THIS trip, with the product's own unit
   * -- "20 Bag". The delivered quantity is what this paper is about, not the
   * invoice's, and the unit is appended only where the product carries one and
   * never twice, so a product with no unit prints the bare figure.
   *
   * The figure itself is left as it arrives: this slip has always shown the
   * stored quantity, and rounding it to the branch's money decimals would put a
   * different quantity on a signed paper than the one that left the godown.
   */
  const quantityWithUnit = (line: any): string => {
    const qty = line?.quantity;
    if (qty === null || qty === undefined || qty === '') return '';

    const unit = line?.product?.unit?.name;
    return unit ? `${qty} ${unit}` : String(qty);
  };

  /**
   * The measured figure and the unit it is measured in, in one cell -- the same
   * "256.06 sqf" the Delivery Challan's Meas. column draws.
   *
   * The server works `measurement_qty` out from the DELIVERED quantity against
   * the bill line's saved snapshot, so a partial trip measures only what left.
   * Two decimals, and the line's own measurement unit -- never the product's
   * base unit or the package type. Empty when the line carries no measurement.
   */
  const measurementWithUnit = (line: any): string => {
    const qty = line?.measurement_qty;
    if (qty === null || qty === undefined || qty === '') return '';

    const measured = Number(qty);
    if (!Number.isFinite(measured)) return '';

    const figure = measured.toFixed(2);
    return line?.measurement_unit ? `${figure} ${line.measurement_unit}` : figure;
  };

  if (!delivery) {
    return <div ref={ref} />;
  }

  return (
    <div ref={ref} className="p-8 text-sm text-gray-900 print-root">
      <PrintStyles />

      <div className="print-page">
        {/* The pad is stationery -- the same three lines at the same size on
            every paper the branch prints, and the Cash Book's own header. */}
        <div style={{ fontSize: '1rem' }}>
          <PadPrinting />
        </div>

        <h1 className="mt-3 mb-4 text-center text-2xl font-bold uppercase">
          {t('delivery.print.title')}
        </h1>

        <div className="mb-2 flex justify-between">
          <div>
            <div>
              <strong>{t('delivery.print.vrNo')}</strong> {voucher?.vr_no || '-'}
            </div>
            <div>
              <strong>{t('delivery.print.date')}</strong> {delivery.delivery_date || '-'}
            </div>
            {invoiceNo ? (
              <div>
                <strong>{t('delivery.print.invoiceNo')}</strong> {invoiceNo}
              </div>
            ) : null}
          </div>
          <div className="text-right">
            <div>
              <strong>{t('delivery.print.challan')}</strong> {delivery.challan_no || '-'}
            </div>
            <div>
              <strong>{t('delivery.print.vehicle')}</strong> {delivery.vehicle_no || '-'}
            </div>
          </div>
        </div>

        <div className="mb-3">
          <div>
            <strong>{t('delivery.print.customer')}</strong> {customerName}
          </div>
          {delivery.driver_name ? (
            <div>
              <strong>{t('delivery.print.driver')}</strong> {delivery.driver_name} {delivery.driver_mobile || ''}
            </div>
          ) : null}
          {delivery.receiver_name ? (
            <div>
              <strong>{t('delivery.print.receiver')}</strong> {delivery.receiver_name} {delivery.receiver_mobile || ''}
            </div>
          ) : null}
        </div>

        <table className="w-full border-collapse border border-black text-xs">
          <thead>
            <tr>
              <th className="border border-black px-1 text-center">{t('delivery.col.sl')}</th>
              <th className="border border-black px-1 text-left">{t('delivery.col.product')}</th>
              <th className="border border-black px-1 text-right">{t('delivery.print.meas')}</th>
              <th className="border border-black px-1 text-right">{t('delivery.print.quantity')}</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line: any, index: number) => (
              <tr key={line.id ?? index}>
                <td className="border border-black px-1 text-center">{index + 1}</td>
                <td className="border border-black px-1">
                  {line.product?.name || line.product_id}
                  {/* Packaging only. The line's measurement is drawn in its own
                      Meas. column beside it, so printing it here as well would
                      say the same thing twice. The packaging is worked out from
                      the delivered quantity against the snapshot. */}
                  <LineMeasurementCell {...line} measurement={null} measurement_qty={null} />
                </td>
                <td className="border border-black px-1 text-right">
                  {measurementWithUnit(line)}
                </td>
                <td className="border border-black px-1 text-right">
                  {quantityWithUnit(line)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {delivery.notes ? <div className="mt-3">{t('delivery.print.note')} {delivery.notes}</div> : null}

        <div className="mt-10 flex justify-between">
          <div>{t('delivery.print.receiverSign')}</div>
          <div>{t('delivery.print.authorisedSign')}</div>
        </div>

        <PrintFooter />
      </div>
    </div>
  );
});

export default DeliveryPrint;
