import React from 'react';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { rl } from '../../../../i18n/reportLabel';

export type DepartmentGroup<T> = { key: string; name: string; rows: T[] };

/**
 * Splits sheet rows by the department each row carries (department_id /
 * department_name from the server). Named departments come first, by name;
 * people with none go last under "No Department". Row order inside a
 * department is kept, so the serial order still holds.
 */
export const groupByDepartment = <T extends Record<string, any>>(rows: T[], local: boolean): DepartmentGroup<T>[] => {
  const map = new Map<string, DepartmentGroup<T>>();
  rows.forEach((row) => {
    const id = row.department_id ? String(row.department_id) : '';
    const name = id
      ? (local && row.department_name_local) || row.department_name || id
      : rl('No Department');
    if (!map.has(id)) map.set(id, { key: id, name, rows: [] });
    map.get(id)!.rows.push(row);
  });
  return Array.from(map.values()).sort((a, b) => {
    if (!a.key) return 1;
    if (!b.key) return -1;
    return a.name.localeCompare(b.name);
  });
};

/** True when grouping would say something: at least one row has a department. */
export const hasDepartments = (rows: any[]) => rows.some((row) => Boolean(row?.department_id));

const num = (value: any) => Number(value || 0);
const cell: React.CSSProperties = { border: '1px solid #000', padding: '2px 6px' };
const right: React.CSSProperties = { ...cell, textAlign: 'right' };

/** The last page of a grouped sheet: one line per department, then the total. */
export const DepartmentSummary: React.FC<{ groups: DepartmentGroup<any>[]; fontSize?: number }> = ({ groups, fontSize = 11 }) => {
  const totalOf = (rows: any[], key: string) => rows.reduce((s, r) => s + num(r[key]), 0);
  const all = groups.flatMap((g) => g.rows);
  const deduction = (rows: any[]) => totalOf(rows, 'gross_salary') - totalOf(rows, 'net_salary');

  return (
    <div style={{ fontSize }}>
      <h2 className="mb-2 text-center text-lg font-bold">{rl('Department Summary')}</h2>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ fontWeight: 700, background: '#e5e5e5' }}>
            <td style={cell}>{rl('Sl')}</td>
            <td style={cell}>{rl('Department')}</td>
            <td style={right}>{rl('Employees')}</td>
            <td style={right}>{rl('Total')}</td>
            <td style={right}>{rl('Deduction')}</td>
            <td style={right}>{rl('Net Salary')}</td>
          </tr>
        </thead>
        <tbody>
          {groups.map((g, i) => (
            <tr key={g.key || 'none'}>
              <td style={cell}>{i + 1}</td>
              <td style={cell}>{g.name}</td>
              <td style={right}>{g.rows.length}</td>
              <td style={right}>{thousandSeparator(totalOf(g.rows, 'gross_salary'))}</td>
              <td style={right}>{thousandSeparator(deduction(g.rows))}</td>
              <td style={right}>{thousandSeparator(totalOf(g.rows, 'net_salary'))}</td>
            </tr>
          ))}
          <tr style={{ fontWeight: 700, background: '#e5e5e5' }}>
            <td style={cell} colSpan={2}>{rl('Grand Total')}</td>
            <td style={right}>{all.length}</td>
            <td style={right}>{thousandSeparator(totalOf(all, 'gross_salary'))}</td>
            <td style={right}>{thousandSeparator(deduction(all))}</td>
            <td style={right}>{thousandSeparator(totalOf(all, 'net_salary'))}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};
