import { ICON_BUTTON_QUIET } from '../../../theme/buttonStyles';
﻿import React, { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useReactToPrint } from 'react-to-print';
import { useTranslation } from 'react-i18next';
import { FiPrinter, FiX } from 'react-icons/fi';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { chartDate } from '../../utils/utils-functions/formatDate';
import PadPrinting from '../../utils/utils-functions/PadPrinting';
import PrintFooter from '../../utils/utils-functions/PrintFooter';
import { getMaterialIssueDetails } from './materialIssueSlice';
import PrintStyles from '../../utils/utils-functions/PrintStyles';
import { Button } from '../../../pages/UiElements/CustomButtons';
import { toMaterialIssueSlipData } from '../../utils/print-designer/papers/materialIssuePapers';
import { useDesignedPrint } from '../quotation/reports/quotationReportPrint';

type Props = {
  id: number | string;
  onClose: () => void;
};

// A material issue challan is signed by several people along the chain from the
// store to the site, so the print carries a full row of signature blocks.
// Translation keys, read at render time.
const SIGNATORIES = [
  'stockUi.materialIssue.preparedBy',
  'stockUi.materialIssue.storeInCharge',
  'uiLabel.Received By',
  'stockUi.materialIssue.siteEngineer',
  'stockUi.materialIssue.projectInCharge',
  'stockUi.materialIssue.authorizedBy',
];

const MaterialIssuePrintModal: React.FC<Props> = ({ id, onClose }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const [master, setMaster] = useState<any>(null);
  const [details, setDetails] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const printRef = useRef<HTMLDivElement>(null);
  const printOld = useReactToPrint({
    contentRef: printRef,
    documentTitle: master?.issue_no ? `MaterialIssue-${master.issue_no}` : 'MaterialIssue',
  });

  // The branch's saved `material_issue` layout where there is one.
  const designed = useDesignedPrint('material_issue', t('tabLabel.Material Issue'));

  useEffect(() => {
    setLoading(true);
    setError('');
    dispatch(
      getMaterialIssueDetails(id, (response: any) => {
        if (response?.success) {
          setMaster(response.data?.master || null);
          setDetails(Array.isArray(response.data?.details) ? response.data.details : []);
        } else {
          setError(response?.message || t('stockUi.materialIssue.detailsLoadFailed'));
        }
        setLoading(false);
      }),
    );
  }, [dispatch, id]);

  const totalQty = details.reduce((sum, row) => sum + Number(row?.quantity || 0), 0);

  const handlePrint = () => {
    designed.print(
      toMaterialIssueSlipData({ master, details, formatDate: chartDate }),
      printOld,
    );
  };

  return (
    <div
      className="fixed inset-0 z-1001 flex items-center justify-center bg-black/50 px-3 py-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-xl bg-[rgb(var(--c-surface))] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Toolbar (not printed) */}
        <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3">
          <h3 className="text-base font-semibold text-gray-800 dark:text-[rgb(var(--c-text))]">{t('tabLabel.Material Issue')}</h3>
          <div className="flex items-center gap-2">
            <Button
              onClick={handlePrint}
              disabled={loading || !!error}
              variant="primary"
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium disabled:opacity-50"
            >
              <FiPrinter /> {t('uiLabel.Print')}
            </Button>
            <Button
              onClick={onClose}
              className={`${ICON_BUTTON_QUIET} w-8 rounded-full`}
            >
              <FiX />
            </Button>
          </div>
        </div>

        <div className="max-h-[80vh] overflow-y-auto p-3">
          {designed.node}
          {loading && <p className="py-8 text-center text-gray-500">{t('uiLabel.Loading...')}</p>}
          {error && <p className="py-8 text-center text-red-600">{error}</p>}

          {!loading && !error && master && (
            /* ===== Printable challan (always light, like a real document) ===== */
            <div ref={printRef} className="bg-white p-6 text-[13px] text-gray-900">
              <PrintStyles />
              <style>{`@media print {}`}</style>

              {/* Letterhead (shared branch / company pad) */}
              <PadPrinting />

              {/* Title */}
              <h2 className="my-4 text-center text-lg font-bold uppercase">{t('stockUi.materialIssue.challanTitle')}</h2>

              {/* Header meta */}
              <div className="mb-3 grid grid-cols-2 gap-x-8 gap-y-1">
                <div>
                  <b>{t('stockUi.materialIssue.issueNo')}:</b> {master.issue_no || '-'}
                </div>
                <div className="text-right">
                  <b>{t('uiLabel.Date')}:</b> {chartDate(master.issue_date) || '-'}
                </div>
                <div>
                  <b>{t('uiLabel.Project / Site')}:</b> {master.project_name || '-'}
                </div>
                <div className="text-right">
                  <b>{t('uiLabel.From Warehouse')}:</b> {master.warehouse_name || t('uiLabel.Not Applicable')}
                </div>
                <div>
                  <b>{t('uiLabel.Received By')}:</b> {master.received_by || '-'}
                </div>
                <div className="text-right">
                  <b>{t('uiLabel.Voucher No')}:</b> {master.vr_no || '-'}
                </div>
              </div>

              {/* Items */}
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="w-[1%] whitespace-nowrap border border-black px-2 py-1 text-center">#</th>
                    <th className="border border-black px-2 py-1 text-left">{t('uiLabel.Product')}</th>
                    <th className="w-24 border border-black px-2 py-1 text-right">{t('uiLabel.Quantity')}</th>
                    <th className="border border-black px-2 py-1 text-left">{t('uiLabel.Building / Floor')}</th>
                    <th className="border border-black px-2 py-1 text-left">{t('uiLabel.Work Item')}</th>
                    <th className="border border-black px-2 py-1 text-left">{t('uiLabel.Note')}</th>
                  </tr>
                </thead>
                <tbody>
                  {details.map((row, index) => (
                    <tr key={row.id ?? index}>
                      <td className="w-[1%] whitespace-nowrap border border-black px-2 py-1 text-center">{index + 1}</td>
                      <td className="border border-black px-2 py-1">{row.product_name || '-'}</td>
                      <td className="border border-black px-2 py-1 text-right">
                        {thousandSeparator(Number(row.quantity || 0))} {row.unit_name || ''}
                      </td>
                      <td className="border border-black px-2 py-1">{row.building || '-'}</td>
                      <td className="border border-black px-2 py-1">{row.work_item || '-'}</td>
                      <td className="border border-black px-2 py-1">{row.note || '-'}</td>
                    </tr>
                  ))}
                  {details.length === 0 && (
                    <tr>
                      <td colSpan={6} className="border border-black px-2 py-3 text-center">
                        {t('uiLabel.No items')}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td
                      colSpan={2}
                      className="border border-black px-2 py-1 text-right font-semibold"
                    >
                      {t('stockUi.materialIssue.totalQuantity')}
                    </td>
                    <td className="border border-black px-2 py-1 text-right font-semibold">
                      {thousandSeparator(totalQty)}
                    </td>
                    <td className="border border-black px-2 py-1" colSpan={3}></td>
                  </tr>
                </tbody>
              </table>

              {master.note && (
                <div className="mt-3">
                  <b>{t('uiLabel.Note')}:</b> {master.note}
                </div>
              )}

              {/* Signatures */}
              <div className="mt-16 grid grid-cols-3 gap-x-8 gap-y-16 text-xs">
                {SIGNATORIES.map((label) => (
                  <div key={label} className="text-center">
                    <div className="mx-auto w-40 border-t border-black pt-1">{t(label)}</div>
                  </div>
                ))}
              </div>

              {/* Software-developed-by footer (pinned to page bottom in print) */}
              <PrintFooter fixed />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MaterialIssuePrintModal;
