import { ICON_BUTTON_QUIET } from '../../../theme/buttonStyles';
import React, { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { useReactToPrint } from 'react-to-print';
import { FiPrinter, FiX } from 'react-icons/fi';
import { Button } from '../../../pages/UiElements/CustomButtons';
import ProductOutSlipPrint from './ProductOutSlipPrint';
import { getProductOutDetails } from './productOutSlice';

type Props = {
  id: number | string;
  onClose: () => void;
};

/**
 * The Damage / Loss Slip in a dialog, opened from the write-off list.
 *
 * The paper itself is ProductOutSlipPrint, because the Product In Out ledger
 * prints the same one when its voucher number is clicked -- see the note there.
 */
const ProductOutPrintModal: React.FC<Props> = ({ id, onClose }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const [master, setMaster] = useState<any>(null);
  const [details, setDetails] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const printRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: master?.out_no ? `ProductOut-${master.out_no}` : 'ProductOut',
  });

  useEffect(() => {
    setLoading(true);
    setError('');
    dispatch(
      getProductOutDetails(id, (response: any) => {
        if (response?.success) {
          setMaster(response.data?.master || null);
          setDetails(Array.isArray(response.data?.details) ? response.data.details : []);
        } else {
          setError(response?.message || t('stockUi.productOut.failedToLoad'));
        }
        setLoading(false);
      }),
    );
  }, [dispatch, id]);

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
          <h3 className="text-base font-semibold text-gray-800 dark:text-[rgb(var(--c-text))]">
            {t('menuLabel.Product Out')}
          </h3>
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
          {loading && <p className="py-8 text-center text-gray-500">{t('uiLabel.Loading…')}</p>}
          {error && <p className="py-8 text-center text-red-600">{error}</p>}

          {!loading && !error && master && (
            /* The paper itself lives in ProductOutSlipPrint -- the Product In Out
               ledger draws the same one when its voucher number is clicked. */
            <ProductOutSlipPrint ref={printRef} data={{ master, details }} />
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductOutPrintModal;
