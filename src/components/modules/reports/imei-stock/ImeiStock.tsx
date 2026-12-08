import { useEffect, useMemo, useRef, useState } from 'react';
import { ICON_BUTTON_QUIET } from '../../../../theme/buttonStyles';
import { SURFACE } from '../../../../theme/surfaceStyles';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FiCheckSquare, FiHome, FiPrinter, FiRefreshCcw } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useReactToPrint } from 'react-to-print';

import Loader from '../../../../common/Loader';
import { Button, ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import ProductDropdown from '../../../utils/utils-functions/ProductDropdown';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import httpService from '../../../services/httpService';
import routes from '../../../services/appRoutes';
import { API_REPORT_STOCK_IMEI_DATA_URL } from '../../../services/apiRoutes';
import { Select } from '../../../utils/fields/FormControls';
import { FIELD_SELECT } from '../../../../theme/fieldStyles';
import { useTranslation } from 'react-i18next';
import { useSavedPaper } from '../../../utils/print-designer/useSavedPaper';
import { toImeiStockData } from '../../../utils/print-designer/papers/productReportPapers';

type ProductOption = {
  value: string;
  label: string;
};

const extractImeis = (payload: any): string[] => {
  const source = payload?.data?.data ?? payload?.data ?? payload;

  if (Array.isArray(source)) {
    return source.map((item) => String(item ?? '').trim()).filter(Boolean);
  }

  if (source && typeof source === 'object') {
    return Object.values(source).map((item) => String(item ?? '').trim()).filter(Boolean);
  }

  return [];
};

const ImeiStock = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const printRef = useRef<HTMLDivElement>(null);
  const [searchParams] = useSearchParams();
  const branchDdlData = useSelector((state: any) => state.branchDdl);

  const initialBranchId = searchParams.get('branch_id') || '';
  const initialItemId = searchParams.get('item_id') || '';

  const [branchId, setBranchId] = useState(initialBranchId);
  const [selectedProduct, setSelectedProduct] = useState<ProductOption | null>(
    initialItemId ? { value: initialItemId, label: `Product #${initialItemId}` } : null,
  );
  const [imeis, setImeis] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    dispatch(getDdlProtectedBranch() as any);
  }, [dispatch]);

  const branchOptions = useMemo(() => branchDdlData?.protectedData?.data || [], [branchDdlData]);
  const selectedProductId = selectedProduct?.value || '';

  const handleLoad = async () => {
    if (!selectedProductId) {
      toast.info(t('reportUiB.selectProduct'));
      return;
    }

    setLoading(true);
    try {
      const { data } = await httpService.get(API_REPORT_STOCK_IMEI_DATA_URL, {
        params: {
          branch_id: branchId,
          item_id: selectedProductId,
        },
      });

      setImeis(extractImeis(data));
    } catch (error: any) {
      setImeis([]);
      toast.error(error?.response?.data?.message || t('reportUiB.reportLoadFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setBranchId('');
    setSelectedProduct(null);
    setImeis([]);
  };

  const printOld = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('tabLabel.IMEI Stock'),
  });
  // The branch's saved IMEI Stock paper, or the old sheet.
  const { printPaper, paper } = useSavedPaper('imei_stock', t('tabLabel.IMEI Stock'));
  const handlePrint = () =>
    printPaper({
      fallback: printOld,
      branchId,
      build: () =>
        toImeiStockData(imeis, {
          branchName: branchOptions.find((branch: any) => String(branch.id) === String(branchId))?.name || t('uiLabel.All Branch'),
          productName: selectedProduct?.label || '',
        }),
    });

  const labelClass = 'mb-1 block text-xs font-bold text-slate-950 dark:text-[rgb(var(--c-text))]';
  // The shared field height, as the other stock reports use it -- a hand-set
  // `h-10` here stood 40px tall against the product dropdown's 34px.
  const controlClass = `${FIELD_SELECT} w-full px-2 text-sm font-medium`;

  return (
    <div className="min-h-screen bg-[rgb(var(--c-page))] px-2 py-3 text-[rgb(var(--c-text))]">
      <HelmetTitle title={t('tabLabel.IMEI Stock')} />

      <div className={`${SURFACE} px-5 py-4 shadow-sm`}>


        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
          <div>
            <label className={labelClass}>{t('uiLabel.Select Branch')}</label>
            <Select
              value={branchId}
              onChange={(event) => setBranchId(event.target.value)}
              className={controlClass}
            >
              <option value="">{t('uiLabel.All Branch')}</option>
              {branchOptions.map((branch: any) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label className={labelClass}>{t('uiLabel.Select Product')}</label>
              <Button
                type="button"
                onClick={() => setSelectedProduct(null)}
                className={`${ICON_BUTTON_QUIET} mb-1`}
                title={t('uiLabel.Clear product')}
              >
                
              </Button>
            </div>
            <ProductDropdown
              value={selectedProduct}
              onSelect={(selected) => setSelectedProduct(selected ? { value: String(selected.value), label: selected.label } : null)}
            />
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <ButtonLoading
              onClick={handleLoad}
              buttonLoading={loading}
              label={t('uiLabel.Go')}
              icon={<FiCheckSquare />}
              className="px-5 uppercase"
            />
            <ButtonLoading
              onClick={handlePrint}
              buttonLoading={false}
              label={t('uiLabel.Print')}
              icon={<FiPrinter />}
              className="px-5 uppercase"
              disabled={imeis.length === 0}
            />
            <ButtonLoading
              onClick={() => navigate(routes.dashboard)}
              buttonLoading={false}
              label={t('uiLabel.Home')}
              icon={<FiHome />}
              className="px-5 uppercase"
            />
          </div>
        </div>
      </div>

      <div ref={printRef} className={`mt-4 ${SURFACE} px-5 py-5 text-center shadow-sm`}>
       

        {loading ? (
          <div className="py-8">
            <Loader />
          </div>
        ) : imeis.length > 0 ? (
          <ol className="inline-flex flex-col items-start gap-2 text-left">
            {imeis.map((imei, index) => (
              <li key={`${imei}-${index}`} className="text-base text-slate-800 dark:text-slate-100">
                <span className="mr-2">{index + 1}.</span>
                <span className="text-lg font-medium text-green-600 dark:text-green-400">{imei}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="py-5 text-sm text-slate-500 dark:text-slate-300">
            {t('uiLabel.No IMEI stock data found.')}
          </p>
        )}
      </div>
      {paper}
    </div>
  );
};

export default ImeiStock;
