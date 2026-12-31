import React from 'react';
import { localField, personNameOf } from '../../../../i18n/displayName';
import { useTranslation } from 'react-i18next';
import PrintStyles from '../../../utils/utils-functions/PrintStyles';
import PadPrinting from '../../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../../utils/utils-functions/PrintFooter';
import { employeeGroup } from '../../../utils/fields/DataConstant';
import { formatMobile, useMobileFormat } from '../../../utils/utils-functions/mobileFormat';
import { FaKipSign } from 'react-icons/fa6';

type EmployeeRow = {
  serial?: number | string;
  employee_serial?: string | number;
  employee_group?: string;
  name?: string;
  designation_name?: string;
  mobile?: string;
  branch_name?: string;
};

type Props = {
  rows: EmployeeRow[];
  title?: string;
  rowsPerPage?: number;
  fontSize?: number;
  branchName?: string;
};

const chunkRows = <T,>(data: T[], size: number): T[][] => {
  if (size <= 0) return [data];
  const out: T[][] = [];
  for (let i = 0; i < data.length; i += size) {
    out.push(data.slice(i, i + size));
  }
  return out;
};

const employeeGroupMap = Object.fromEntries(
  employeeGroup
    .filter(g => g.id !== '') // "Select All" বাদ
    .map(g => [g.id.toString(), g.name])
);

const EmployeePrint = React.forwardRef<HTMLDivElement, Props>(
  (
    {
      rows,
      title,
      rowsPerPage = 20,
      fontSize = 10,
      branchName,
    },
    ref,
  ) => {
    const pages = chunkRows(rows || [], rowsPerPage);
    const mobileFormat = useMobileFormat();
    const fs = fontSize;
    const { t } = useTranslation();

    return (
      <div ref={ref} className="p-8 text-gray-900 print-root">
        <PrintStyles />

        {pages.map((pageRows, pIdx) => (
          <div key={pIdx} className="print-page">
            <PadPrinting />

            {/* Header */}
            <div className="mb-4 text-center">
              <h1 className="text-xl font-bold">{title || t('uiLabel.Employee List')}</h1>
            </div>

            {/* Table */}
            <table className="w-full border-collapse table-fixed">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border border-gray-900 w-[2.5rem] whitespace-nowrap px-2 py-2 text-center" style={{ fontSize: fs }}>#</th>
                  <th className="border border-gray-900 p-2 w-20 text-center" style={{ fontSize: fs }}>{t('uiLabel.Sal SL')}</th>
                  <th className="border border-gray-900 p-2" style={{ fontSize: fs }}>{t('uiLabel.Employee Name')}</th>
                  <th className="border border-gray-900 p-2" style={{ fontSize: fs }}>{t('uiLabel.Section')}</th>
                  <th className="border border-gray-900 p-2" style={{ fontSize: fs }}>{t('uiLabel.Designation')}</th>
                  <th className="border border-gray-900 p-2 w-24" style={{ fontSize: fs }}>{t('uiLabel.Mobile')}</th>
                  <th className="border border-gray-900 p-2" style={{ fontSize: fs }}>{t('uiLabel.Project')}</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.length ? (
                  pageRows.map((row, idx) => (
                    <tr key={idx} className="avoid-break">
                      <td className="border border-gray-900 whitespace-nowrap px-2 py-1 text-center" style={{ fontSize: fs }}>
                        {row.serial ?? idx + 1}
                      </td>
                      <td className="border border-gray-900 p-1 text-center" style={{ fontSize: fs }}>
                        {row.employee_serial || '-'}
                      </td>
                      <td className="border border-gray-900 p-1" style={{ fontSize: fs }}>
                        {personNameOf(row)}
                      </td>
                      <td className="border border-gray-900 p-1" style={{ fontSize: fs }}>
                        {/* {row.employee_group || '-'} */}
                        {employeeGroupMap[row.employee_group?.toString()] || '-'}
                      </td>
                      <td className="border border-gray-900 p-1" style={{ fontSize: fs }}>
                        {localField(row, 'designation_name') || '-'}
                      </td>
                      <td className="border border-gray-900 p-1 text-center" style={{ fontSize: fs }}>
                        {formatMobile(row.mobile, mobileFormat) || '-'}
                      </td>
                      <td className="border border-gray-900 p-1" style={{ fontSize: fs }}>
                        {localField(row, 'branch_name') || '-'}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="border border-gray-900 py-6 text-center">
                      {t('uiLabel.No data found')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* Footer */}
            <PrintFooter page={pIdx + 1} total={pages.length} />

            {pIdx !== pages.length - 1 && <div className="page-break" />}
          </div>
        ))}
      </div>
    );
  },
);

EmployeePrint.displayName = 'EmployeePrint';
export default EmployeePrint;
