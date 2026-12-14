import React, { useEffect, useRef, useState } from 'react';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { FiPrinter } from 'react-icons/fi';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import httpService from '../../../services/httpService';
import { API_PRINT_TEMPLATE_URL } from '../../../services/apiRoutes';
import DocumentPrint from '../../../utils/print-designer/DocumentPrint';
import type { DocumentData } from '../../../utils/print-designer/DocumentPrint';
import { normalizeTemplate } from '../../../utils/print-designer/printTemplate';
import type { PrintTemplate } from '../../../utils/print-designer/printTemplate';
import { useLanguage } from '../../../../i18n/useLanguage';
import { toYearlyDocuments, YEARLY_DOC_TYPES } from './yearlyDocumentData';
import { API_SALARY_SHEET_PRINT_URL } from '../../../services/apiRoutes';
import { PrintBranch } from '../../../utils/utils-functions/printBranch';
import YearlyEmployeeSelect from './YearlyEmployeeSelect';
import { rl } from '../../../../i18n/reportLabel';
import YearlySalaryPrint, { YearlyPrintKind } from './YearlySalaryPrint';
import { buildYearEmployees, YearEmployee, yearOf } from './yearlySalaryData';

type Props = {
  /** The screen's own list: one row per salary sheet of the searched year. */
  sheetList: any[];
  fontSize: number;
  branch?: PrintBranch;
};

/**
 * The three yearly prints of the Salary Sheet screen. The month summary prints
 * straight from the list; the employee-wise sheet and the statement first load
 * every sheet of the year, one request each.
 */
const YearlySalaryPrintMenu = ({ sheetList, fontSize, branch }: Props) => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  /** The statement's employee picker: shown once the year is loaded. */
  const [people, setPeople] = useState<YearEmployee[] | null>(null);
  const [job, setJob] = useState<{
    kind: YearlyPrintKind;
    employees: YearEmployee[];
    /** The branch's saved Paper Layout; absent, the screen's own paper prints. */
    design?: { template: PrintTemplate; docs: DocumentData[] };
  } | null>(null);
  const { code: languageCode } = useLanguage();
  const printRef = useRef<HTMLDivElement>(null);
  const listRef = useRef(sheetList);
  listRef.current = sheetList;

  const year = yearOf(sheetList[0]?.payment_month);

  const print = useReactToPrint({
    contentRef: printRef,
    documentTitle: `${rl('Yearly Salary Sheet')} ${year}`,
    onAfterPrint: () => setJob(null),
  });

  useEffect(() => {
    if (!job) return undefined;
    const timer = setTimeout(() => print(), 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job]);

  // Another year, branch or a fresh payment: what was loaded is out of date.
  useEffect(() => setPeople(null), [sheetList]);

  const startPrint = async (kind: YearlyPrintKind, employees: YearEmployee[]) => {
    let layout: any = null;
    try {
      const response = await httpService.get(
        `${API_PRINT_TEMPLATE_URL}/${YEARLY_DOC_TYPES[kind]}`,
        branch?.id ? { params: { branch_id: branch.id } } : undefined,
      );
      layout = response?.data?.data?.data?.layout ?? null;
    } catch {
      layout = null;
    }
    if (!layout) {
      setJob({ kind, employees });
      return;
    }

    const template = normalizeTemplate(layout, YEARLY_DOC_TYPES[kind]);
    // The layout's own Print language wins; otherwise the screen's.
    const local = template.language === 'local' || languageCode !== 'en';
    const docs = toYearlyDocuments({ kind, year, local, branchName: branch?.name, sheetList, employees })
      .map((data) => ({ ...data, branch }));
    setJob({ kind, employees, design: { template, docs } });
  };

  const loadEmployees = async () => {
    const list = sheetList;
    const sheets: { paymentMonth: string; rows: any[] }[] = [];
    // One at a time: a year can hold many sheets across branches.
    for (const row of list) {
      const response = await httpService.post(API_SALARY_SHEET_PRINT_URL, row);
      sheets.push({ paymentMonth: row.payment_month, rows: response?.data?.data ?? [] });
    }
    // The list changed while this was loading: these sheets are not its own.
    return listRef.current === list ? buildYearEmployees(sheets) : null;
  };

  const handleChoose = async (kind: YearlyPrintKind) => {
    setOpen(false);
    if (sheetList.length === 0) {
      toast.info(t('hrmSalary.yearlySearchFirst'));
      return;
    }
    if (kind === 'month') {
      await startPrint(kind, []);
      return;
    }

    setLoading(true);
    try {
      const employees = await loadEmployees();
      if (!employees) return;
      if (kind === 'employee') await startPrint(kind, employees);
      else setPeople(employees);
    } catch (error: any) {
      console.error('Yearly salary print error:', error);
      toast.error(error?.response?.data?.message || error?.response?.data?.error || t('hrmSalary.detailsLoadFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handlePerson = (key: string) => {
    if (!people) return;
    void startPrint('statement', key === 'all' ? people : people.filter((p) => p.key === key));
  };

  return (
    <div className="flex items-center gap-2">
      {/* Closes when focus leaves the button and its list. */}
      <div
        className="relative"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
        }}
      >
        <ButtonLoading
          onClick={(e: React.MouseEvent) => {
            e.preventDefault();
            setOpen((value) => !value);
          }}
          buttonLoading={loading}
          label={t('hrmSalary.yearlyPrint')}
          icon={<FiPrinter size={15} />}
          className="whitespace-nowrap"
        />
        {open ? (
          <div className="absolute left-0 top-full z-20 mt-1 min-w-full whitespace-nowrap rounded border border-slate-300 bg-white py-1 text-sm shadow-lg dark:border-slate-600 dark:bg-slate-800">
            {([
              ['employee', 'hrmSalary.yearlyByEmployee'],
              ['month', 'hrmSalary.yearlyByMonth'],
              ['statement', 'hrmSalary.yearlyStatement'],
            ] as const).map(([kind, label]) => (
              <button
                key={kind}
                type="button"
                onClick={() => handleChoose(kind)}
                className="block w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                {t(label)}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {people ? <YearlyEmployeeSelect people={people} onSelect={handlePerson} /> : null}

      <div className="hidden">
        {job?.design ? (
          <div ref={printRef}>
            {job.design.docs.map((data, index) => (
              <div key={index} style={index < job.design!.docs.length - 1 ? { breakAfter: 'page' } : undefined}>
                <DocumentPrint template={job.design!.template} data={data} />
              </div>
            ))}
          </div>
        ) : job ? (
          <YearlySalaryPrint
            ref={printRef}
            kind={job.kind}
            year={year}
            fontSize={fontSize}
            branch={branch}
            sheetList={sheetList}
            employees={job.employees}
          />
        ) : null}
      </div>
    </div>
  );
};

export default YearlySalaryPrintMenu;
