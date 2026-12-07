import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import Table from '../../../utils/others/Table';
import Loader from '../../../../common/Loader';

import httpService from '../../../services/httpService';
import { API_HOTEL_BOOKING_DUE_URL } from '../../../services/apiRoutes';
import routes from '../../../services/appRoutes';
import { formatDayMonthYear } from '../../../utils/utils-functions/formatDate';
import { money } from '../setupHelpers';

/**
 * Booking-wise due: stays that have ended and still owe.
 *
 * ⚠️ THIS PAGE, NOT THE LEDGER HEAD, IS THE REAL PICTURE. Advance Against
 * Booking nets one guest's advance against another guest's balance, so its own
 * total hides both. The footer sets what is owed on ended stays beside what is
 * held on open ones, so the head can be reconciled against it.
 *
 * Every row opens the folio, where the three ways out are: take the money,
 * move it to a party, or write it off.
 */
const BookingDueReport = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<any>(null);

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const res = await httpService.get(API_HOTEL_BOOKING_DUE_URL);

      if (res.data?.success === true) {
        setReport(res.data?.data?.data ?? res.data?.data ?? null);
      } else {
        toast.error(res.data?.message || t('hotelUi.bookingDue.loadFailed'));
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hotelUi.bookingDue.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  const columns = useMemo(
    () => [
      {
        key: 'booking_no',
        header: t('uiLabel.Booking'),
        render: (row: any) => (
          <button
            type="button"
            className="text-primary underline"
            onClick={() => navigate(`${routes.hotel_booking_folio}/${row.booking_id}`)}
          >
            {row.booking_no}
          </button>
        ),
      },
      { key: 'guest', header: t('uiLabel.Guest'), render: (row: any) => row.guest ?? '—' },
      { key: 'mobile', header: t('uiLabel.Mobile'), render: (row: any) => row.mobile ?? '—' },
      {
        key: 'checkout_date',
        header: t('uiLabel.Checked out'),
        render: (row: any) => (row.checkout_date ? formatDayMonthYear(row.checkout_date) : '—'),
      },
      {
        key: 'billed',
        header: t('uiLabel.Billed'),
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (row: any) => money(row.billed),
      },
      {
        key: 'paid',
        header: t('uiLabel.Paid'),
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (row: any) => money(row.paid),
      },
      {
        key: 'written_off',
        header: t('uiLabel.Written off'),
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (row: any) => (Number(row.written_off) ? money(row.written_off) : '—'),
      },
      {
        key: 'due',
        header: t('uiLabel.Due'),
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (row: any) => (
          <strong className="text-danger dark:text-red-400">{money(row.due)}</strong>
        ),
      },
      {
        key: 'days_overdue',
        header: t('uiLabel.Days'),
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (row: any) => row.days_overdue ?? '—',
      },
      { key: 'checked_out_by', header: t('hotelUi.bookingDue.checkedOutBy'), render: (row: any) => row.checked_out_by ?? '—' },
      { key: 'reason', header: t('uiLabel.Reason'), render: (row: any) => row.reason ?? '—' },
    ],
    [navigate, t],
  );

  return (
    <div>
      <HelmetTitle title={t('hotelUi.bookingDue.title')} />

      {loading ? <Loader /> : null}

      <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
        {t('hotelUi.bookingDue.intro')}
      </p>

      {/* Nothing below until the answer is in: an empty table and 0.00 totals
          while loading read as "nobody owes anything". */}
      {report ? (
      <>
      <Table
        columns={columns}
        data={report?.rows ?? []}
        noDataMessage={t('hotelUi.bookingDue.noData')}
      />

      {/* The two halves of the Advance Against Booking head. */}
      <div className="mt-4 grid max-w-xl grid-cols-1 gap-3 rounded border border-[rgb(var(--c-border))] p-3 text-sm sm:grid-cols-2">
        <div>
          <div className="text-xs text-gray-500 dark:text-gray-400">
            {report?.totals?.count === 1
              ? t('hotelUi.bookingDue.totalDueOne', { n: report?.totals?.count ?? 0 })
              : t('hotelUi.bookingDue.totalDueMany', { n: report?.totals?.count ?? 0 })}
          </div>
          <div className="text-base font-semibold text-danger dark:text-red-400">
            {money(report?.totals?.due ?? 0)}
          </div>
        </div>
        <div>
          <div className="text-xs text-gray-500 dark:text-gray-400">
            {t('hotelUi.bookingDue.advanceHeld')}
          </div>
          <div className="text-base font-semibold text-black dark:text-white">
            {money(report?.totals?.advance_held ?? 0)}
          </div>
        </div>
      </div>

      {report?.note ? (
        <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">{report.note}</p>
      ) : null}
      </>
      ) : null}
    </div>
  );
};

export default BookingDueReport;
