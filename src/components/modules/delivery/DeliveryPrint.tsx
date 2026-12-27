import React, { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import PadPrinting from '../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../utils/utils-functions/PrintStyles';
import { formatAppDate } from '../../utils/utils-functions/appDate';

/** Centi-units, so 0.1 + 0.2 never prints as 0.30000000000000004. */
const centi = (value: any): number => Math.round(Number(value) * 100);
/** A figure without trailing zeros: 40, 2.5, 2.25. */
const figure = (c: number): string => String(c / 100);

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
  const isTiles = Boolean(useSelector((s: any) => s.branchList?.currentBranch?.is_tiles_and_sanitary));
  const delivery = data?.delivery;
  const voucher = data?.voucher;
  const lines: any[] = Array.isArray(delivery?.details) ? delivery.details : [];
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

  /**
   * The packaging of what left on this trip, worded so it cannot be misread.
   *
   * The server's packaging_text ("2 Pcs 2 Box") reads the package as the BIGGER
   * unit holding package_size of the product's unit (1 Bag = 50 Kg). Tiles
   * products are set up the other way round: unit Box, package Pcs, size = pieces
   * in a box (1 Box = 4 Pcs). Read the server's way, 10 Box came out as
   * "2 Pcs 2 Box". So on a Tiles branch the quantity is whole boxes plus loose
   * pieces, with the piece count: "10 Box = 40 Pcs", "2 Box + 2 Pcs = 10 Pcs".
   * Elsewhere the server's breakdown stands, joined with "+": "2 Bag + 20 Kg".
   *
   * ponytail: the direction is taken from the branch's Tiles flag, not the
   * product; a Tiles product whose package is the bigger unit would misread.
   * Add a per-product direction if such products appear.
   */
  const packagingWithUnit = (line: any): string => {
    const size = centi(line?.package_size);
    const qty = centi(line?.quantity);
    if (!(size > 0) || !(qty > 0)) return '';

    const unit = line?.product?.unit?.name || '';
    const pkg = line?.package_unit || '';
    const join = (parts: string[]) => parts.filter(Boolean).join(' + ');
    const part = (c: number, name: string) => (c > 0 ? `${figure(c)} ${name}`.trim() : '');

    if (isTiles) {
      const boxes = Math.floor(qty / 100) * 100;
      const loose = Math.round(((qty - boxes) * size) / 100);
      const pieces = Math.round((qty * size) / 100);
      return `${join([part(boxes, unit), part(loose, pkg)])} = ${figure(pieces)} ${pkg}`.trim();
    }

    const full = Math.floor(qty / size);
    return join([part(full * 100, pkg), part(qty - full * size, unit)]);
  };

  /**
   * The quantity total, one figure per unit: "12.00 Box, 4.00 Pcs" when the
   * lines mix units, a single "16.00 Box" when they do not.
   */
  const totalByUnit = (): string => {
    const sums = new Map<string, number>();
    lines.forEach((line) => {
      const c = centi(line?.quantity);
      if (!Number.isFinite(c) || c === 0) return;
      const unit = line?.product?.unit?.name || '';
      sums.set(unit, (sums.get(unit) || 0) + c);
    });
    // Two decimals, the way each line's Quantity cell prints the stored figure.
    return Array.from(sums, ([unit, c]) => `${(c / 100).toFixed(2)} ${unit}`.trim()).join(', ');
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
              <strong>{t('delivery.print.date')}</strong> {formatAppDate(delivery.delivery_date) || '-'}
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
              <th className="border border-black w-[1%] whitespace-nowrap px-2 text-center">#</th>
              <th className="border border-black px-1 text-left">{t('delivery.col.product')}</th>
              <th className="border border-black px-1 text-right">{t('delivery.print.meas')}</th>
              <th className="border border-black px-1 text-right">{t('delivery.print.quantity')}</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line: any, index: number) => (
              <tr key={line.id ?? index}>
                <td className="border border-black w-[1%] whitespace-nowrap px-2 text-center">{index + 1}</td>
                <td className="border border-black px-1">
                  {line.product?.name || line.product_id}
                  {/* Packaging only. The line's measurement is drawn in its own
                      Meas. column beside it, so printing it here as well would
                      say the same thing twice. */}
                  {packagingWithUnit(line) ? (
                    <div className="text-xs leading-tight text-gray-500">
                      <span className="font-medium">{t('delivery.print.packaging')}</span>{' '}
                      {packagingWithUnit(line)}
                    </div>
                  ) : null}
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
          {lines.length > 0 ? (
            <tfoot>
              <tr className="font-bold">
                <td className="border border-black px-1 text-right" colSpan={3}>
                  {t('delivery.print.total')}
                </td>
                <td className="border border-black px-1 text-right">{totalByUnit()}</td>
              </tr>
            </tfoot>
          ) : null}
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
