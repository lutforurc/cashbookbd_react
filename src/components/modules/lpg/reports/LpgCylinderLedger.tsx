import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import dayjs from 'dayjs';
import InputDatePicker from '../../../utils/fields/DatePicker';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import { FIELD_LABEL } from '../../../../theme/fieldStyles';
import { API_LPG_REPORT_CYLINDER_LEDGER_URL } from '../../../services/apiRoutes';
import { CylinderSelect, withBangla } from '../lpgTrxShared';
import {
  LpgReport,
  asText,
  cylinderName,
  qty,
  showDate,
  useLpgCylinderList,
} from '../lpgShared';

/** A party's cylinder movements, voucher by voucher, with the running owed balance. */
export default function LpgCylinderLedger() {
  const { t } = useTranslation();
  const [from, setFrom] = useState<Date | null>(
    dayjs().startOf('month').toDate(),
  );
  const [to, setTo] = useState<Date | null>(new Date());
  const [party, setParty] = useState<any>(null);
  const [cylinder, setCylinder] = useState('');
  const { list: cylinders } = useLpgCylinderList();

  return (
    <>
      <HelmetTitle title={t('lpg:report.ledger.title')} />
      <LpgReport
        title={t('lpg:report.ledger.title')}
        docType="lpg_cylinder_ledger"
        url={API_LPG_REPORT_CYLINDER_LEDGER_URL}
        params={{
          from: asText(from),
          to: asText(to),
          party: party?.value || undefined,
          cylinder: cylinder || undefined,
        }}
        subtitle={[`${showDate(from)} — ${showDate(to)}`, party?.label]
          .filter(Boolean)
          .join(' · ')}
        landscape
        // The opening owed count leads the rows, as a ledger's opening balance does.
        rowsFrom={(p: any) =>
          p && p.opening !== undefined
            ? [
                {
                  id: 'opening',
                  vr_no: t('lpg:openingBalance'),
                  balance: p.opening,
                },
                ...(Array.isArray(p.rows) ? p.rows : []),
              ]
            : []
        }
        filters={
          <>
            <div>
              <InputDatePicker
                onRange={(from, to) => {
                  setFrom(from);
                  setTo(to);
                }}
                label={t('lpg:from')}
                className="w-full text-sm font-medium"
                selectedDate={from}
                setSelectedDate={setFrom}
                setCurrentDate={setFrom}
              />
            </div>
            <div>
              <InputDatePicker
                label={t('lpg:to')}
                className="w-full text-sm font-medium"
                selectedDate={to}
                setSelectedDate={setTo}
                setCurrentDate={setTo}
              />
            </div>
            <div className="min-w-[240px]">
              <label className={`${FIELD_LABEL} block text-sm`}>
                {t('lpg:col.party')}
              </label>
              <DdlMultiline
                acType={'3'}
                value={party}
                onSelect={(o: any) =>
                  setParty(o ? { value: o.value, label: o.label } : null)
                }
                className="w-full"
              />
            </div>
            <div className="w-52">
              <CylinderSelect
                id="lpgLedgerCylinder"
                name="cylinder"
                label={t('lpg:col.cylinder')}
                value={cylinder}
                onChange={(e) => setCylinder(e.target.value)}
                data={[
                  { id: '', name: t('lpg:allCylinders') },
                  ...cylinders.map((c) => ({
                    id: String(c.id),
                    name: withBangla(cylinderName(c), c),
                    search: `${cylinderName(c)} ${c.bangla_name ?? ''}`,
                  })),
                ]}
              />
            </div>
          </>
        }
        columns={[
          {
            key: 'date',
            header: t('lpg:col.date'),
            width: 80,
            render: (r) => (r.date ? showDate(r.date) : ''),
          },
          { key: 'vr_no', header: t('lpg:col.voucherNo'), width: 130 },
          {
            key: 'type',
            header: t('lpg:col.type'),
            render: (r) =>
              r.type
                ? t(`lpg:type.${r.type}`, {
                    defaultValue: r.type_label ?? String(r.type),
                  })
                : '',
          },
          { key: 'party_name', header: t('lpg:col.party') },
          {
            key: 'cylinder',
            header: t('lpg:col.cylinder'),
            render: (r) => cylinderName(r),
          },
          { key: 'out', header: t('lpg:col.out'), num: 'qty' },
          { key: 'in', header: t('lpg:col.in'), num: 'qty' },
          {
            key: 'balance',
            header: t('lpg:col.balance'),
            width: 70,
            right: true,
            render: (r) => (r.balance === undefined ? '' : qty(r.balance)),
          },
        ]}
      />
    </>
  );
}
