import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import Table from '../../../utils/others/Table';
import httpService from '../../../services/httpService';
import { API_QUOTATION_REPORT_EXPIRING_URL } from '../../../services/apiRoutes';
import { StatusBadge, money, partyText, reportError, rowsOf, showDate, unwrap } from './quotationReportShared';
import { PrintButton } from '../../../../pages/UiElements/CustomButtons';
import { daysLeftOf, toExpiringDocumentData, useDesignedPrint } from './quotationReportPrint';

const DAY_CHOICES = [3, 7, 15, 30];

/**
 * Open quotations (Draft, Sent, Accepted) running out within the chosen days,
 * and below them the open ones already past their date -- the follow-up list.
 */
export default function ExpiringSoon() {
  const { t } = useTranslation();
  const [days, setDays] = useState(7);
  const [rows, setRows] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);
  const designed = useDesignedPrint('quotation_expiring', t('quotationReport.expiring.title'));

  useEffect(() => {
    let live = true;
    setLoading(true);
    httpService
      .get(API_QUOTATION_REPORT_EXPIRING_URL, { params: { days } })
      .then((response: any) => {
        if (!live) return;
        const payload = unwrap(response);
        // Either one list flagged by is_expired, or the two lists apart.
        const all = Array.isArray(payload?.expiring) || Array.isArray(payload?.expired)
          ? [...(payload.expiring ?? []), ...(payload.expired ?? []).map((r: any) => ({ ...r, is_expired: true }))]
          : rowsOf(payload);
        setRows(all);
      })
      .catch((error: any) => {
        if (live) {
          reportError(error, t('quotationReport.loadFailed'));
          setRows(null);
        }
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [days, t]);

  const list = rows ?? [];
  const soon = list.filter((r) => !r.is_expired);
  const expired = list.filter((r) => r.is_expired);

  const columns = [
    {
      key: 'no',
      header: t('quotationReport.col.no'),
      cellClass: 'whitespace-nowrap',
      render: (r: any) => (
        <Link to={`/quotation/view/${r.id}`} className="text-primary hover:underline">
          {r.quotation_no}
          {Number(r.revision) ? ` (${t('quotationReport.col.rev')} ${r.revision})` : ''}
        </Link>
      ),
    },
    { key: 'date', header: t('quotationReport.col.date'), cellClass: 'whitespace-nowrap', render: (r: any) => showDate(r.quotation_date) },
    { key: 'party', header: t('quotationReport.col.customer'), render: (r: any) => partyText(r) },
    { key: 'valid', header: t('quotationReport.col.validUntil'), cellClass: 'whitespace-nowrap', render: (r: any) => showDate(r.valid_until) },
    {
      key: 'left',
      header: t('quotationReport.col.daysLeft'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (r: any) => daysLeftOf(r),
    },
    { key: 'status', header: t('quotationReport.col.status'), render: (r: any) => <StatusBadge row={r} /> },
    { key: 'total', header: t('quotationReport.col.total'), headerClass: 'text-right', cellClass: 'text-right', render: (r: any) => money(r.total) },
  ];

  return (
    <div>
      <HelmetTitle title={t('quotationReport.expiring.title')} />

      <div className="mb-3 flex items-end gap-3">
        <div className="w-48">
          <DropdownCommon
            id="quotationExpiringDays"
            name="days"
            label={t('quotationReport.expiring.within')}
            value={String(days)}
            onChange={(e) => setDays(Number(e.target.value))}
            data={DAY_CHOICES.map((n) => ({ id: String(n), name: t('quotationReport.expiring.days', { count: n }) }))}
          />
        </div>
        {designed.printBoxes}
        <PrintButton
          onClick={() => designed.print(toExpiringDocumentData({ soon, expired, days, t }))}
          label={t('quotationReport.print')}
          className="px-6"
          disabled={!list.length}
        />
      </div>

      {loading ? <Loader /> : null}

      <h2 className="mb-2 text-base font-semibold">{t('quotationReport.expiring.soon')}</h2>
      <Table columns={columns} data={soon} getRowKey={(r: any) => r.id} noDataMessage={t('quotationReport.noData')} />

      <h2 className="mb-2 mt-5 text-base font-semibold text-red-600">{t('quotationReport.expiring.already')}</h2>
      <Table columns={columns} data={expired} getRowKey={(r: any) => r.id} noDataMessage={t('quotationReport.noData')} />
      {designed.node}
    </div>
  );
}
