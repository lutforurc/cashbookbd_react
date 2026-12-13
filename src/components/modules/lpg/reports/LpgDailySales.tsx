import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import dayjs from 'dayjs';
import InputDatePicker from '../../../utils/fields/DatePicker';
import { API_LPG_REPORT_DAILY_SALES_URL } from '../../../services/apiRoutes';
import { LpgReport, asText, showDate } from '../lpgShared';

/** One row per day: how many refills, packages and bare cylinders went out, and the money in each. */
export default function LpgDailySales() {
  const { t } = useTranslation();
  const [from, setFrom] = useState<Date | null>(
    dayjs().startOf('month').toDate(),
  );
  const [to, setTo] = useState<Date | null>(new Date());

  return (
    <>
      <HelmetTitle title={t('lpg:report.dailySales.title')} />
      <LpgReport
        title={t('lpg:report.dailySales.title')}
        docType="lpg_daily_sales"
        url={API_LPG_REPORT_DAILY_SALES_URL}
        params={{ from: asText(from), to: asText(to) }}
        subtitle={`${showDate(from)} — ${showDate(to)}`}
        autoLoad
        landscape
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
          </>
        }
        columns={[
          {
            key: 'date',
            header: t('lpg:col.date'),
            render: (r) => showDate(r.date ?? r.vr_date),
          },
          { key: 'vouchers', header: t('lpg:col.vouchers'), num: 'qty' },
          { key: 'refill_qty', header: t('lpg:col.refill'), num: 'qty' },
          { key: 'package_qty', header: t('lpg:col.package'), num: 'qty' },
          {
            key: 'cylinder_only_qty',
            header: t('lpg:col.cylinderOnly'),
            num: 'qty',
          },
          { key: 'gas_amount', header: t('lpg:col.gasAmount'), num: 'money' },
          {
            key: 'cylinder_amount',
            header: t('lpg:col.cylinderAmount'),
            num: 'money',
          },
          { key: 'item_amount', header: t('lpgTrx:itemsTotal'), num: 'money' },
          {
            key: 'exchange_charge',
            header: t('lpg:col.exchangeCharge'),
            num: 'money',
          },
          { key: 'discount', header: t('lpg:col.discount'), num: 'money' },
          { key: 'total', header: t('lpg:col.total'), num: 'money' },
        ]}
      />
    </>
  );
}
