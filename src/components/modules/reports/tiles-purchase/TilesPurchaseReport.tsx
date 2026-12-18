import { useRef, useState } from 'react';
import InputDatePicker from '../../../utils/fields/DatePicker';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { FiCheckSquare, FiRotateCcw } from 'react-icons/fi';
import { useReactToPrint } from 'react-to-print';
import dayjs from 'dayjs';

import { ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Table from '../../../utils/others/Table';
import { FIELD_SELECT } from '../../../../theme/fieldStyles';
import { totalsOf, TilesPurchaseRow } from './tilesPurchaseCalc';
import type { TilesPurchaseInvoice } from './tilesPurchaseDemo';
import { useDesignedPrint } from '../../quotation/reports/quotationReportPrint';
import { toTilesPurchaseDocumentData } from '../../../utils/print-designer/papers/tilesPurchasePapers';

/**
 * Tiles purchase report: the shop's Excel sheet, one table per purchase
 * invoice of the chosen supplier in the chosen month.
 *
 * ⚠️ NOT AVAILABLE YET. The API has no endpoint for it -- the company
 * measurement and the commission settings it needs do not exist yet -- so the
 * screen says so and shows no figures. It used to show DEMO_INVOICES, which
 * read as real data. The layout and every figure's arithmetic
 * (tilesPurchaseCalc: computeRow, missingFields) are kept for when the data
 * source exists; feed `invoices` from it then.
 *
 * An invoice with a line whose settings are missing is not shown at all:
 * the report stops for it and names the products and fields, rather than
 * printing a sheet with holes in it.
 */

/** Fixed decimals with the en-IN grouping; '-' for nothing, as the paper leaves it. */
const fmt = (n: number, decimals = 2) =>
  Number.isFinite(n) && Math.abs(n) >= 0.5 * 10 ** -decimals
    ? n.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    : '-';

// The headings drawn are headerRowsFor()'s; `header` here names the column
// in the Table's show/hide menu.
const num = (key: keyof TilesPurchaseRow, header: string, decimals = 2, width = 'w-24') => ({
  key,
  header,
  cellClass: `${width} text-right whitespace-nowrap`,
  render: (row: TilesPurchaseRow) => fmt(row[key] as number, decimals),
});

const columns = [
  { key: 'sn', header: 'SN', cellClass: 'w-10 text-center', render: (_: any, i: number) => i + 1 },
  { key: 'code', header: 'Code', cellClass: 'w-44 whitespace-nowrap' },
  { key: 'size', header: 'Size', cellClass: 'w-16 whitespace-nowrap' },
  num('box', 'Box', 2, 'w-16'),
  num('companyMeasurement', 'Company Measurement', 4),
  num('sft', 'SFT'),
  num('rate', 'Rate', 2, 'w-20'),
  num('withoutMeasurement', 'Without Measurement'),
  num('monthly', 'Monthly SFT', 2, 'w-16'),
  num('monthlyTotal', 'Monthly Total'),
  num('broken', 'Broken SFT', 4, 'w-20'),
  num('brokenTotal', 'Broken Total'),
  num('quarterly', 'Quarterly SFT', 2, 'w-16'),
  num('quarterlyTotal', 'Quarterly Total'),
  num('offer', 'Offer SFT', 2, 'w-16'),
  num('offerTotal', 'Offer Total'),
  num('invoice', 'Invoice', 2, 'w-28'),
  num('actualPerSft', 'Actual Price/SFT'),
  num('actualPerPcs', 'Actual Price/pcs'),
  num('quantity', 'Quaty', 0, 'w-16'),
  num('total', 'Total', 2, 'w-28'),
];

const single = (label: string) => ({ label, rowSpan: 2, className: 'text-center align-middle' });
const group = (label: string) => ({ label, colSpan: 2, className: 'text-center' });
const sub = (label: string) => ({ label, className: 'text-center' });

const headerRowsFor = (invoice: TilesPurchaseInvoice) => {
  const date = dayjs(invoice.invoiceDate);

  return [
    [{ label: <div className="text-center text-base font-semibold normal-case">{invoice.supplier}</div>, colSpan: columns.length }],
    [
      {
        label: (
          <div className="flex justify-between font-normal normal-case">
            <span>Invoice No: {invoice.invoiceNo}</span>
            <span>Month: {date.format('MMM-YY')}</span>
            <span>Invoice Date: {date.format('DD-MM-YY')}</span>
          </div>
        ),
        colSpan: columns.length,
      },
    ],
    [
      single('SN'), single('Code'), single('Size'), single('Box'), single('Company Measurement'), single('SFT'),
      single('Rate'), single('Without Measurement'),
      group('Monthly'), group('Broken'), group('Quarterly'), group('Offer'),
      single('Invoice'), single('Actual Price/SFT'), single('Actual Price/pcs'), single('Quaty'), single('Total'),
    ],
    [sub('SFT'), sub('Total'), sub('SFT'), sub('Total'), sub('SFT'), sub('Total'), sub('SFT'), sub('Total')],
  ];
};

const footerRowsFor = (rows: TilesPurchaseRow[]) => {
  const t = totalsOf(rows);
  const cell = (n: number, decimals = 2) => ({ label: fmt(n, decimals), className: 'text-right font-semibold whitespace-nowrap' });
  const blank = { label: '' };

  return [[
    { label: 'Total', colSpan: 3, className: 'text-right font-semibold' },
    cell(t.box), blank, cell(t.sft), blank, blank,
    blank, cell(t.monthlyTotal), blank, cell(t.brokenTotal), blank, cell(t.quarterlyTotal), blank, cell(t.offerTotal),
    cell(t.invoice), blank, blank, cell(t.quantity, 0), cell(t.total),
  ]];
};

const currentMonth = () => dayjs().format('YYYY-MM');

const TilesPurchaseReport = () => {
  const { t } = useTranslation();
  const [month, setMonth] = useState<string>(currentMonth);
  const [applied, setApplied] = useState<{ month: string } | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  // No data source yet (see the note above): nothing is ever listed.
  const invoices: { invoice: TilesPurchaseInvoice; problems: { code: string; missing: string[] }[]; rows: TilesPurchaseRow[] }[] = [];

  const apply = () => {
    if (!month) {
      toast.info(t('reportUiB.chooseMonthFirst'));
      return;
    }
    setApplied({ month });
  };

  const reset = () => {
    setMonth(currentMonth());
    setApplied(null);
  };

  const handlePrint = useReactToPrint({ contentRef: printRef, documentTitle: t('reportUiB.tilesPurchaseReport') });

  // The branch's `tiles_purchase` layout from Paper Layout where one is saved;
  // none saved = the sheet below, as before. Invoices with missing settings
  // stay off the paper, as they stay off the sheet's tables.
  const designed = useDesignedPrint('tiles_purchase', t('reportUiB.tilesPurchaseReport'));
  const printReport = () =>
    designed.print(
      toTilesPurchaseDocumentData(
        invoices.filter((one) => !one.problems.length),
        applied ? dayjs(`${applied.month}-01`).format('MMM YYYY') : '',
        fmt,
        (date) => dayjs(date).format('MMM-YY'),
        (date) => dayjs(date).format('DD-MM-YY'),
      ),
      handlePrint,
    );

  return (
    <div>
      <HelmetTitle title={t('reportUiB.tilesPurchaseReport')} />

      <div className="mb-3 rounded-sm border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
        {t('reportUiB.tilesPurchaseNotAvailable')}
      </div>

      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="contents [&>*]:min-w-[min(180px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full xl:[&>*]:min-w-[min(150px,100%)] [&>*]:flex-1">
          <div>
            <InputDatePicker
              id="tiles_purchase_month"
              label={t('uiLabel.Month')}
              month
              fullMonth
              selectedDate={new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1)}
              setSelectedDate={(date) => date && setMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`)}
              setCurrentDate={() => undefined}
            />
          </div>
        </div>

        <div className="ml-auto flex flex-wrap items-end justify-end gap-2">
          <ButtonLoading onClick={apply} buttonLoading={false} label={t('uiLabel.Apply')} icon={<FiCheckSquare />} className="px-6" />
          <ButtonLoading onClick={reset} buttonLoading={false} label={t('uiLabel.Reset')} icon={<FiRotateCcw />} className="px-4" />
          {designed.printBoxes}
          <PrintButton onClick={printReport} label={t('uiLabel.Print')} className="px-6" disabled={!invoices.length} />
        </div>
      </div>

      <div ref={printRef} className="space-y-6">
        {applied && !invoices.length ? (
          <p className="text-sm text-[rgb(var(--c-text-muted))]">{t('reportUiB.tilesPurchaseNoInvoices', { month: dayjs(`${applied.month}-01`).format('MMM YYYY') })}</p>
        ) : null}

        {invoices.map(({ invoice, problems, rows }) =>
          problems.length ? (
            <div key={invoice.mtmId} className="rounded-sm border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-700 dark:bg-red-950 dark:text-red-200">
              <div className="font-semibold">{t('reportUiB.invoiceSettingsMissing', { invoice: invoice.invoiceNo })}</div>
              <ul className="mt-1 list-disc pl-5">
                {problems.map((p) => (
                  <li key={p.code}>{p.code}: {p.missing.join(', ')}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div key={invoice.mtmId} className="break-after-page">
              <Table
                columns={columns as any}
                data={rows}
                headerRows={headerRowsFor(invoice) as any}
                footerRows={footerRowsFor(rows) as any}
                getRowKey={(row: any, i: number) => `${row.code}-${i}`}
                noDataMessage={t('reportUiB.noLines')}
              />
            </div>
          )
        )}
      </div>
      {designed.node}
    </div>
  );
};

export default TilesPurchaseReport;
