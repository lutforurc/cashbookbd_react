import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useReactToPrint } from 'react-to-print';
import { FiArrowLeft, FiCheckSquare } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import DocumentPrint from '../../utils/print-designer/DocumentPrint';
import type { DocumentData } from '../../utils/print-designer/DocumentPrint';
import { normalizeTemplate } from '../../utils/print-designer/printTemplate';
import type { PrintTemplate } from '../../utils/print-designer/printTemplate';
import type { LpgDocType } from '../../utils/print-designer/papers/lpgPapers';
import routes from '../../services/appRoutes';

import {
  ButtonLoading,
  PrintButton,
} from '../../../pages/UiElements/CustomButtons';
import Loader from '../../../common/Loader';
import Table from '../../utils/others/Table';
import PadPrinting from '../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../utils/utils-functions/PrintFooter';
import PrintStyles from '../../utils/utils-functions/PrintStyles';
import httpService from '../../services/httpService';
import { API_LPG_CYLINDERS_URL, API_PRINT_TEMPLATE_URL } from '../../services/apiRoutes';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import {
  money,
  reportError,
  rowsOf,
  unwrap,
} from '../quotation/reports/quotationReportShared';

export {
  asText,
  money,
  reportError,
  rowsOf,
  showDate,
  unwrap,
} from '../quotation/reports/quotationReportShared';

/** Straight back to the LPG dashboard, on the LPG screens. */
export const LpgBackButton = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <ButtonLoading
      onClick={() => navigate(routes.lpg_dashboard)}
      buttonLoading={false}
      label={t('lpg:backToDashboard')}
      icon={<FiArrowLeft />}
      className="mr-0 whitespace-nowrap"
    />
  );
};

export const SECTION =
  'rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3';

/** A count through the app's thousandSeparator ("-" for zero, commas); whole counts drop the ".00". */
export const qty = (n: any) => {
  const v = Number(n) || 0;
  const s = thousandSeparator(v);
  return Number.isInteger(v) ? s.replace(/\.0+$/, '') : s;
};

/** "Brand 12 Kg" for a cylinder row, whatever names the API used. */
export const cylinderName = (row: any) =>
  row?.cylinder_name ||
  [row?.brand_name ?? row?.brand, row?.size_name ?? row?.size]
    .filter(Boolean)
    .join(' ') ||
  '';

/** The branch's cylinders (GET lpg/cylinders), for dropdowns and the setup tables. */
export const useLpgCylinderList = (reloadKey = 0) => {
  const { t } = useTranslation();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let live = true;
    setLoading(true);
    httpService
      .get(API_LPG_CYLINDERS_URL)
      .then((response: any) => live && setList(rowsOf(unwrap(response))))
      .catch((error: any) => live && reportError(error, t('lpg:loadFailed')))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [reloadKey, t]);

  return { list, loading };
};

/** One report column. `num` right-aligns, formats as a count (or money) and totals it in the footer. */
export type LpgColumn = {
  key: string;
  header: string;
  num?: 'qty' | 'money';
  /** A narrow column (px), on screen and on paper. */
  width?: number;
  /** Right-aligned without being totalled (a running balance). */
  right?: boolean;
  render?: (row: any, index: number) => ReactNode;
};

type ReportProps = {
  title: string;
  url: string;
  /** Query sent with the GET; a new object triggers nothing, Apply does. */
  params?: Record<string, any>;
  /** Filters drawn left of Apply / Print. */
  filters?: ReactNode;
  /** A line under the printed title (dates, party). */
  subtitle?: string;
  columns: LpgColumn[];
  /** Load once on open, without waiting for Apply. */
  autoLoad?: boolean;
  landscape?: boolean;
  /** Rows out of the answer, when they are not simply its list. */
  rowsFrom?: (payload: any) => any[];
  /** Its Paper Layout paper. A saved layout prints through it; none saved = the paper below, as before. */
  docType: LpgDocType;
};

const cellOf = (c: LpgColumn, r: any, i: number) =>
  c.render
    ? c.render(r, i)
    : c.num === 'money'
      ? money(r[c.key])
      : c.num
        ? qty(r[c.key])
        : (r[c.key] ?? '');

/**
 * Every LPG report is the same page (the caller draws HelmetTitle, so the
 * title row's help button finds the screen): filters, Apply, Print, one table, and the
 * same table again on the printed paper. Only the columns and the URL differ.
 */
export function LpgReport({
  title,
  url,
  params = {},
  filters,
  subtitle,
  columns,
  autoLoad,
  landscape,
  rowsFrom,
  docType,
}: ReportProps) {
  const { t } = useTranslation();
  const [rows, setRows] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const load = async () => {
    setLoading(true);
    try {
      const response = await httpService.get(url, {
        params: paramsRef.current,
      });
      const payload = unwrap(response);
      setRows(rowsFrom ? rowsFrom(payload) : rowsOf(payload));
    } catch (error: any) {
      reportError(error, t('lpg:loadFailed'));
      setRows(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (autoLoad) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const printBespoke = useReactToPrint({
    contentRef: printRef,
    documentTitle: title,
  });

  // The branch's own layout (Settings -> Paper Layout), when one is saved: set
  // at the click, printed once on the page, cleared after.
  const settings = useSelector((state: any) => state.settings);
  const [designDoc, setDesignDoc] = useState<{
    template: PrintTemplate;
    data: DocumentData;
  } | null>(null);
  const designRef = useRef<HTMLDivElement>(null);
  const printDesignDoc = useReactToPrint({
    contentRef: designRef,
    documentTitle: title,
    onAfterPrint: () => setDesignDoc(null),
  });
  useEffect(() => {
    if (!designDoc) return undefined;
    // The short wait is for the letterhead image PadPrinting loads.
    const timer = setTimeout(() => printDesignDoc(), 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [designDoc]);

  // Owner rule: no saved layout (or any failure fetching it) = the bespoke paper.
  const handlePrint = async () => {
    let layout: any = null;
    try {
      const response = await httpService.get(
        `${API_PRINT_TEMPLATE_URL}/${docType}`,
        { params: { branch_id: settings?.data?.branch?.id } },
      );
      layout = response?.data?.data?.data?.layout ?? null;
    } catch {
      layout = null;
    }
    if (!layout) {
      printBespoke();
      return;
    }
    // Row keys are `lpg_` + the column's key (see papers/lpgPapers.ts): counts
    // and money as figures, the rest as the screen writes them.
    setDesignDoc({
      template: normalizeTemplate(layout, docType),
      data: {
        basic: { lpg_title: title, lpg_subtitle: subtitle ?? '' },
        products: list.map((r, i) => ({
          sl: i + 1,
          ...Object.fromEntries(
            columns.map((c) => {
              const cell = c.num
                ? Number(r[c.key]) || 0
                : c.right
                  ? r[c.key]
                  : cellOf(c, r, i);
              return [
                `lpg_${c.key}`,
                typeof cell === 'object' && cell !== null ? '' : cell,
              ];
            }),
          ),
        })),
      },
    });
  };
  const list = Array.isArray(rows) ? rows : [];
  const sum = (key: string) =>
    list.reduce((s, r) => s + (Number(r[key]) || 0), 0);
  const firstNum = columns.findIndex((c) => c.num);
  const totals =
    list.length && firstNum > 0
      ? columns
          .slice(firstNum)
          .map((c) =>
            c.num === 'money'
              ? money(sum(c.key))
              : c.num
                ? qty(sum(c.key))
                : '',
          )
      : null;

  const tableColumns = [
    {
      key: '__sl',
      header: t('lpg:col.sl'),
      width: 40,
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (_r: any, i: number) => i + 1,
    },
    ...columns.map((c) => ({
      key: c.key,
      header: c.header,
      width: c.width,
      headerClass: c.num || c.right ? 'text-right' : undefined,
      cellClass: c.num || c.right ? 'text-right' : undefined,
      render: (r: any, i: number) => cellOf(c, r, i),
    })),
  ];

  const footerRows = totals
    ? [
        [
          {
            label: t('lpg:total'),
            colSpan: firstNum + 1,
            className: 'text-right font-semibold',
          },
          ...totals.map((label) => ({
            label,
            className: 'text-right font-semibold',
          })),
        ],
      ]
    : [];

  return (
    <div>
      {/* The filters share the width and the buttons sit at the right, so
          they drop below only when the line is truly full. */}
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="contents [&>*]:min-w-[min(150px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full [&>*]:flex-1">{filters}</div>
        <div className="ml-auto flex flex-wrap items-end justify-end gap-2">
          <ButtonLoading
            onClick={load}
            buttonLoading={loading}
            label={t('lpg:apply')}
            icon={<FiCheckSquare />}
            className="px-6"
          />
          <PrintButton
            onClick={handlePrint}
            label={t('lpg:print')}
            className="px-6"
            disabled={!list.length}
          />
          <LpgBackButton />
        </div>
      </div>

      {loading ? <Loader /> : null}

      <Table
        stickyHeader
        columns={tableColumns}
        data={list}
        footerRows={footerRows}
        getRowKey={(r: any, i: number) => r.id ?? i}
        // A row with any figure below zero gets a light tint (owner, 6 Dec 2026).
        rowClassName={(r: any) =>
          columns.some((c) => (c.num || c.right) && Number(r[c.key]) < 0)
            ? 'bg-red-50 dark:bg-red-900/20'
            : ''
        }
        noDataMessage={rows ? t('lpg:noData') : t('lpg:pressApply')}
      />

      <div className="hidden">
        <div ref={printRef} className="p-8 text-sm text-gray-900 print-root">
          <PrintStyles orientation={landscape ? 'landscape' : 'portrait'} />
          <div className="print-page">
            <PadPrinting />
            <h1 className="text-center text-2xl font-bold">{title}</h1>
            {subtitle ? (
              <div className="mb-2 text-center text-xs">{subtitle}</div>
            ) : null}
            <table className="w-full border-collapse" style={{ fontSize: 10 }}>
              <thead className="bg-gray-100">
                <tr>
                  {tableColumns.map((c) => (
                    <th
                      key={c.key}
                      className={`border border-gray-900 px-1.5 py-1 ${c.headerClass ?? 'text-left'}`}
                      style={c.width ? { width: c.width } : undefined}
                    >
                      {c.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map((r, i) => (
                  <tr key={r.id ?? i} className="avoid-break">
                    {tableColumns.map((c) => (
                      <td
                        key={c.key}
                        className={`border border-gray-900 px-1.5 py-1 ${c.cellClass ?? ''}`}
                      >
                        {c.render(r, i)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {totals ? (
                <tfoot>
                  <tr className="font-semibold">
                    <td
                      colSpan={firstNum + 1}
                      className="border border-gray-900 px-1.5 py-1 text-right"
                    >
                      {t('lpg:total')}
                    </td>
                    {totals.map((label, i) => (
                      <td
                        key={i}
                        className="border border-gray-900 px-1.5 py-1 text-right"
                      >
                        {label}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              ) : null}
            </table>
            <PrintFooter fixed fontSize={10} />
          </div>
        </div>
        {designDoc ? (
          <DocumentPrint
            ref={designRef}
            template={designDoc.template}
            data={designDoc.data}
          />
        ) : null}
      </div>
    </div>
  );
}
