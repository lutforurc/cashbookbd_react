import { ICON_BUTTON_QUIET } from '../../../../theme/buttonStyles';
import InputDatePicker from '../../../utils/fields/DatePicker';
import { useCallback, useEffect, useState } from 'react';
import { FiPrinter, FiX } from 'react-icons/fi';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { appDayjsFormat } from '../../../utils/utils-functions/appDate';

import Table from '../../../utils/others/Table';
import Loader from '../../../../common/Loader';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import { FIELD_LABEL, fieldClass } from '../../../../theme/fieldStyles';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import httpService from '../../../services/httpService';
import { API_HOTEL_VOUCHER_LIST_URL } from '../../../services/apiRoutes';

export type HotelVoucherKind = 'payment' | 'received' | 'asset';

export interface HotelVoucherRow {
  main_trx_id: number;
  vr_no: string;
  vr_date: string;
  manual_voucher_no: string | null;
  particulars: string;
  amount: number;
}

interface Props {
  kind: HotelVoucherKind;
  onClose: () => void;
  /** Handed the row; the screen prints it through its VoucherPrintRegistry. */
  onPrint: (row: HotelVoucherRow) => void;
}

// Translation keys under hotelUi.voucherList, read at render.
const HEADING: Record<HotelVoucherKind, string> = {
  payment: 'headingPayment',
  received: 'headingReceived',
  asset: 'headingAsset',
};

/**
 * The List button on the three hotel money screens: one month's vouchers of
 * that kind, newest first, each one printable.
 *
 * ⚠️ A PANEL ON THE SCREEN, NOT A PAGE. The clerk opens it to reprint the
 * voucher they wrote ten minutes ago, and a page turn would throw away the
 * half-filled form underneath.
 *
 * ⚠️ A FAILED READ SAYS SO. An empty table means the month had none; a read
 * that failed shows the server's sentence instead, never an empty table.
 */
const HotelVoucherList = ({ kind, onClose, onPrint }: Props) => {
  const { t } = useTranslation();
  const [month, setMonth] = useState(dayjs().format('YYYY-MM'));
  const [rows, setRows] = useState<HotelVoucherRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!/^\d{4}-\d{2}$/.test(month)) return;

    setLoading(true);
    setFailed(null);

    try {
      const res = await httpService.get(`${API_HOTEL_VOUCHER_LIST_URL}/${kind}`, {
        params: { month },
      });
      const body = res?.data;

      // A refusal rides HTTP 200 with success:false -- see the save handlers.
      if (!body?.success) {
        setRows([]);
        setTotal(0);
        setFailed(body?.message || t('hotelUi.voucherList.readFailed'));
        return;
      }

      const data = body?.data?.data ?? {};
      setRows(data.rows ?? []);
      setTotal(Number(data.total) || 0);
    } catch (error: any) {
      setRows([]);
      setTotal(0);
      setFailed(error?.response?.data?.message || t('hotelUi.voucherList.readFailed'));
    } finally {
      setLoading(false);
    }
  }, [kind, month, t]);

  useEffect(() => {
    load();
  }, [load]);

  const columns = [
    {
      key: 'vr_date',
      header: t('uiLabel.Date'),
      // ⚠️ Fixed widths on every column but Particulars. Without them the
      // table is laid out by content, the head names push it wider than the
      // panel, and Amount and Print -- the two columns the list is for --
      // end up scrolled off the right edge.
      width: 100,
      render: (row: HotelVoucherRow) => dayjs(row.vr_date).format(appDayjsFormat()),
    },
    {
      key: 'vr_no',
      header: t('uiLabel.Voucher No'),
      width: 150,
      render: (row: HotelVoucherRow) => (
        <span>
          {row.vr_no}
          {row.manual_voucher_no ? (
            <span className="ml-1 text-xs text-gray-500 dark:text-gray-400">
              ({row.manual_voucher_no})
            </span>
          ) : null}
        </span>
      ),
    },
    {
      key: 'particulars',
      header: t('uiLabel.Particulars'),
      // Cut to the column, the whole of it on hover.
      render: (row: HotelVoucherRow) => <span title={row.particulars}>{row.particulars}</span>,
    },
    {
      key: 'amount',
      header: t('uiLabel.Amount'),
      width: 120,
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: HotelVoucherRow) => thousandSeparator(Number(row.amount)),
    },
    {
      key: 'action',
      header: t('uiLabel.Print'),
      width: 70,
      headerClass: 'text-center w-20',
      cellClass: 'text-center',
      render: (row: HotelVoucherRow) => (
        <button
          type="button"
          onClick={() => onPrint(row)}
          title={t('hotelUi.voucherList.printVoucher', { no: row.vr_no })}
          className={`${ICON_BUTTON_QUIET} rounded border border-[rgb(var(--c-border))]`}
        >
          <FiPrinter size={14} />
        </button>
      ),
    },
  ];

  return (
    <div className="mb-3 rounded border border-[rgb(var(--c-border))] p-3">
      <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-wrap items-end gap-3">
          <h2 className="text-base font-semibold text-black dark:text-white">{t(`hotelUi.voucherList.${HEADING[kind]}`)}</h2>
          <div className="w-40">
            <InputDatePicker
              id={`voucher_list_month_${kind}`}
              label={t('uiLabel.Month')}
              month
              fullMonth
              selectedDate={new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1)}
              setSelectedDate={(date) => date && setMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`)}
              setCurrentDate={() => undefined}
            />
          </div>
        </div>

        <ButtonLoading
          onClick={onClose}
          label={t('uiLabel.Close list')}
          variant="default"
          icon={<FiX size={16} />}
        />
      </div>

      {failed ? (
        <p className="mb-2 rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-50">
          {failed}
        </p>
      ) : null}

      <div className="relative">
        {loading ? <Loader /> : null}
        <Table
          columns={columns}
          data={rows}
          // The panel's width exactly, so the column widths above are obeyed
          // and Particulars takes what is left rather than all it wants.
          tableClassName="w-full"
          noDataMessage={failed ? t('hotelUi.voucherList.readFailed') : t('hotelUi.voucherList.noData')}
        />
      </div>

      {rows.length ? (
        <p className="mt-2 text-right text-sm text-gray-600 dark:text-gray-300">
          {rows.length === 1
            ? t('hotelUi.voucherList.countOne', { n: rows.length })
            : t('hotelUi.voucherList.countMany', { n: rows.length })}{' '}
          <strong className="text-black dark:text-white">{thousandSeparator(total)}</strong>
        </p>
      ) : null}
    </div>
  );
};

export default HotelVoucherList;
