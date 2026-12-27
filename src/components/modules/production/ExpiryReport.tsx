import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { FiSearch } from 'react-icons/fi';
import { toast } from 'react-toastify';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../utils/fields/DatePicker';
import InputElement from '../../utils/fields/InputElement';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import routes from '../../services/appRoutes';
import { getProductionExpiry } from './productionSlice';
import { branchTodayIso } from './branchDate';
import { useOnTrxDateChange } from '../../utils/hooks/useTrxDateSync';
import { useTranslation } from 'react-i18next';

const dateFromIso = (value: string): Date | null => {
  const [year, month, day] = String(value || '').split('-').map(Number);
  return year && month && day ? new Date(year, month - 1, day) : null;
};

const isoFromDate = (date: Date | null): string =>
  date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '';

/**
 * Near Expiry -- the batches whose output has expired or is about to.
 *
 * The stock shown is the PRODUCT'S at this branch, not the batch's: the shelf
 * is one FIFO queue per product, and a sale does not say which batch it drew
 * from. So a row says what the batch made and what the branch holds of that
 * product today; a product with nothing on hand is left out by the server.
 */
const ExpiryReport = () => {
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const { t } = useTranslation('common');
  const trxDt = useSelector((s: any) => s.settings?.data?.trx_dt);

  const [asOf, setAsOf] = useState(() => branchTodayIso(trxDt));

  // Day Close moves the date along unless the user picked another one.
  useOnTrxDateChange((before, after) => {
    setAsOf((d) => (d === branchTodayIso(before) ? branchTodayIso(after) : d));
  });
  const [days, setDays] = useState('30');
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<any>(null);

  const rows: any[] = Array.isArray(report?.rows) ? report.rows : [];

  const run = () => {
    setLoading(true);
    dispatch(
      getProductionExpiry({ as_of: asOf, days: Number(days) || 0 }, (response: any) => {
        setLoading(false);
        if (response?.success) setReport(response?.data?.data ?? null);
        else toast.error(response?.message || t('production.expiry.loadFailed'));
      }) as any,
    );
  };

  useEffect(() => {
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cell = 'px-2 py-2 text-gray-900 dark:text-[rgb(var(--c-text))]';

  return (
    <div>
      <HelmetTitle title={t('production.expiry.title')} />

      <div className="mb-3 flex flex-wrap items-end gap-2">
        <div className="w-full md:w-44">
          <InputDatePicker
            id="expiryAsOf"
            name="asOf"
            label={t('production.expiry.asOf')}
            selectedDate={dateFromIso(asOf)}
            setSelectedDate={(date) => setAsOf(isoFromDate(date))}
            setCurrentDate={() => undefined}
            className="w-full"
          />
        </div>
        <div className="w-full md:w-36">
          <InputElement
            id="expiryDays"
            name="days"
            label={t('production.expiry.withinDays')}
            type="number"
            value={days}
            placeholder="30"
            onChange={(e: any) => setDays(e.target.value)}
            className="w-full"
          />
        </div>
        <ButtonLoading
          onClick={run}
          buttonLoading={loading}
          label={t('production.expiry.show')}
          className="whitespace-nowrap text-center mr-0 py-2"
          icon={<FiSearch className="text-lg" />}
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
          <thead className="text-xs text-[rgb(var(--c-text))] uppercase bg-[rgb(var(--c-table-head))]">
            <tr>
              <th className="w-[1%] whitespace-nowrap px-2 py-2 text-center">#</th>
              <th className="px-2 py-2">{t('production.expiry.col.product')}</th>
              <th className="px-2 py-2">{t('production.expiry.col.batch')}</th>
              <th className="px-2 py-2">{t('production.expiry.col.vrNo')}</th>
              <th className="px-2 py-2">{t('production.expiry.col.madeOn')}</th>
              <th className="px-2 py-2">{t('production.expiry.col.expiry')}</th>
              <th className="px-2 py-2 text-right">{t('production.expiry.col.daysLeft')}</th>
              <th className="px-2 py-2 text-right">{t('production.expiry.col.batchMade')}</th>
              <th className="px-2 py-2 text-right">{t('production.expiry.col.productOnHand')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const expired = Number(row.days_left) < 0;
              return (
                <tr
                  key={`${row.production_id}-${row.product_id}-${row.expiry_date}`}
                  className="bg-[rgb(var(--c-table-body))] border-b border-[rgb(var(--c-border))] cursor-pointer"
                  onClick={() => navigate(routes.production_costing.replace(':id', String(row.production_id)))}
                  title={t('production.expiry.openCosting')}
                >
                  <td className={`w-[1%] whitespace-nowrap ${cell} text-center`}>{index + 1}</td>
                  <td className={cell}>
                    {row.product_name || ''} {row.product_code ? `(${row.product_code})` : ''}
                  </td>
                  <td className={cell}>{row.batch_ref || '-'}</td>
                  <td className={cell}>{row.vr_no || '-'}</td>
                  <td className={cell}>{String(row.production_date || '').slice(0, 10)}</td>
                  <td className={cell}>{String(row.expiry_date || '').slice(0, 10)}</td>
                  <td className={`px-2 py-2 text-right font-semibold ${expired ? 'text-red-600' : 'text-gray-900 dark:text-[rgb(var(--c-text))]'}`}>
                    {expired ? t('production.expiry.expiredAgo', { days: Math.abs(Number(row.days_left)) }) : Number(row.days_left)}
                  </td>
                  <td className={`${cell} text-right`}>
                    {thousandSeparator(Number(row.qty))} {row.unit || ''}
                  </td>
                  <td className={`${cell} text-right`}>
                    {thousandSeparator(Number(row.on_hand))} {row.unit || ''}
                  </td>
                </tr>
              );
            })}
            {!rows.length && (
              <tr className="bg-[rgb(var(--c-table-body))] border-b border-[rgb(var(--c-border))]">
                <td colSpan={9} className="px-2 py-3 text-center text-gray-500 dark:text-gray-300">
                  {loading ? t('production.expiry.loading') : t('production.expiry.empty')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
        {t('production.expiry.note')}
      </p>
    </div>
  );
};

export default ExpiryReport;
