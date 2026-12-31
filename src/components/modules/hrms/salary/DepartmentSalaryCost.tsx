import React, { useEffect, useRef, useState } from 'react';
import { localField, personNameOf } from '../../../../i18n/displayName';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { FiSearch } from 'react-icons/fi';
import { useReactToPrint } from 'react-to-print';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import Table from '../../../utils/others/Table';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import MonthDropdown from '../../../utils/components/MonthDropdown';
import { ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import httpService from '../../../services/httpService';
import { API_SALARY_DEPARTMENT_COST_URL } from '../../../services/apiRoutes';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import { rl } from '../../../../i18n/reportLabel';
import { useLanguage } from '../../../../i18n/useLanguage';
import { useLocalDigits } from '../../../../i18n/useLocalDigits';
import { useTranslation } from 'react-i18next';
import { useCashBankPaper } from '../../reports/cashbook/useCashBankPaper';
import { toDepartmentSalaryData } from '../../../utils/print-designer/papers/hrmsPapers';

type Row = {
  department_id: number | null;
  department_name: string | null;
  department_name_local: string | null;
  employees: number;
  gross: number;
  deduction: number;
  net: number;
  overtime: number;
  total_cost: number;
};

const AMOUNTS = ['gross', 'deduction', 'net', 'overtime', 'total_cost'] as const;

/**
 * What one month's salary cost each department: the monthly sheets (gross,
 * deduction, net) and the overtime sheets, from live vouchers only. People
 * with no department are one line at the end.
 */
const DepartmentSalaryCost: React.FC<{ user?: any }> = ({ user }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const branchDdl = useSelector((state: any) => state.branchDdl);
  const settings = useSelector((state: any) => state.settings);
  const { code: languageCode } = useLanguage();
  const local = languageCode !== 'en';
  const digitsRef = useRef<HTMLDivElement>(null);
  useLocalDigits(digitsRef, local);

  const [branchId, setBranchId] = useState<string | number>(user?.branch_id ?? '');
  const [monthId, setMonthId] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  // Type size of the printed table; empty keeps the table's own size.
  const [fontSize, setFontSize] = useState(0);
  const handlePrint = useReactToPrint({ contentRef: printRef, documentTitle: rl('Department Salary Cost') });
  // The branch's saved dept_salary_cost Paper Layout where there is one; the sheet below where not.
  const paper = useCashBankPaper('dept_salary_cost', rl('Department Salary Cost'));
  const printWithPaper = () => {
    const [m, y] = monthId.split('-').map(Number);
    const monthLabel = m && y ? new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' }) : '';
    void paper.print(() => toDepartmentSalaryData({ rows, monthLabel, nameOf }), () => handlePrint(), { rowsPerPage: 0, fontSize });
  };

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
  }, [dispatch]);

  const base = branchDdl?.protectedData?.data || [];
  const branches = settings?.data?.branch?.branch_types_id === 1 ? [{ id: '', name: t('uiLabel.All Projects') }, ...base] : base;

  const search = async () => {
    if (!monthId) {
      toast.error(rl('Please select a month.'));
      return;
    }
    setLoading(true);
    try {
      const res = await httpService.get(API_SALARY_DEPARTMENT_COST_URL, { params: { branch_id: branchId, month_id: monthId } });
      if (res?.data?.success === false) {
        toast.error(res?.data?.message);
        setRows([]);
        return;
      }
      setRows(res?.data?.data?.data || []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message);
    } finally {
      setLoading(false);
    }
  };

  const nameOf = (row: Row) =>
    row.department_id ? (local && row.department_name_local) || row.department_name || '' : rl('No Department');
  const total = (key: (typeof AMOUNTS)[number] | 'employees') => rows.reduce((s, r) => s + Number(r[key] || 0), 0);

  const data = rows.length
    ? [
        ...rows.map((row, i) => ({ ...row, sl: i + 1, name: nameOf(row) })),
        { sl: '', name: rl('Grand Total'), employees: total('employees'), ...Object.fromEntries(AMOUNTS.map((k) => [k, total(k)])), __total: true },
      ]
    : [];

  // Narrow columns (owner, 31 Dec 2026); what does not fit a cell takes more
  // lines instead of being cut (Table cells truncate by default).
  const WRAP = 'whitespace-normal! break-words';
  // Headings break only between words: "EMPLOYEE / S" read as nonsense.
  const WRAP_HEAD = 'whitespace-normal!';

  const money = (key: string) => ({
    key,
    header: rl(
      { gross: 'Total', deduction: 'Deduction', net: 'Net Salary', overtime: 'Overtime', total_cost: 'Total Cost' }[key] as string,
    ),
    width: '120px',
    headerClass: `text-right ${WRAP_HEAD}`,
    cellClass: `text-right ${WRAP}`,
    render: (row: any) => <span className={row.__total ? 'font-bold' : ''}>{thousandSeparator(Number(row[key] || 0))}</span>,
  });

  const columns = [
    { key: 'sl', header: rl('Sl'), width: '56px', headerClass: 'text-center', cellClass: 'text-center' },
    { key: 'name', header: rl('Department'), width: '200px', headerClass: WRAP_HEAD, cellClass: WRAP, render: (row: any) => <span className={row.__total ? 'font-bold' : ''}>{localField(row, 'name')}</span> },
    { key: 'employees', header: rl('Employees'), width: '116px', headerClass: `text-right ${WRAP_HEAD}`, cellClass: `text-right ${WRAP}` },
    ...AMOUNTS.map(money),
  ];

  return (
    <div ref={digitsRef}>
      <HelmetTitle title={rl('Department Salary Cost')} />
      <div className="mb-3 flex flex-wrap items-center gap-2 border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3">
        {/* Both dropdowns fill their parent, so each sits in a fixed box: one line. */}
        <div className="w-full sm:w-64">
          <BranchDropdown
            defaultValue={branchId?.toString()}
            onChange={(e: any) => setBranchId(e.target.value === '' ? '' : Number(e.target.value))}
            className="w-full p-2 text-sm font-medium"
            branchDdl={branches}
          />
        </div>
        <div className="w-full sm:w-48">
          <MonthDropdown
            id="month_id"
            name="month_id"
            value={monthId}
            className="w-full bg-transparent"
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setMonthId(e.target.value)}
          />
        </div>
        <ButtonLoading onClick={search} buttonLoading={loading} disabled={loading} label={t('uiLabel.Search')} icon={<FiSearch className="mr-2" />} className="whitespace-nowrap" />
        {rows.length > 0 && (
          <>
            <PrintFontInput
              id="dept-cost-print-font"
              name="fontSize"
              label=""
              type="text"
              value={fontSize ? String(fontSize) : ''}
              placeholder="14"
              onChange={(e) => {
                const n = parseInt(e.target.value, 10);
                setFontSize(Number.isNaN(n) || n < 0 ? 0 : n);
              }}
              className="font-medium text-sm w-20! text-center"
            />
            <PrintButton onClick={printWithPaper} label={t('uiLabel.Print')} className="whitespace-nowrap" />
          </>
        )}
      </div>

      <Table columns={columns} data={data} />

      <div className="hidden">
        {/* A size from the box reaches every cell; the table's own classes would otherwise win. */}
        <div
          ref={printRef}
          className={`p-4 text-gray-900 ${fontSize ? '[&_table_*]:text-[length:inherit]' : ''}`}
          style={fontSize ? { fontSize } : undefined}
        >
          <PadPrinting />
          <h2 className="my-2 text-center text-lg font-bold">{rl('Department Salary Cost')}</h2>
          <Table columns={columns} data={data} />
        </div>
      </div>
      {paper.node}
    </div>
  );
};

export default DepartmentSalaryCost;
