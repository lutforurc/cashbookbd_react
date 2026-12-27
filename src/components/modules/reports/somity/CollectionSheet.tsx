import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useReactToPrint } from 'react-to-print';
import { useTranslation } from 'react-i18next';
import { FiCheckSquare, FiRefreshCcw } from 'react-icons/fi';
import { toast } from 'react-toastify';
import Select from 'react-select';

import Loader from '../../../../common/Loader';
import { ButtonLoading, PrintButton } from '../../../../pages/UiElements/CustomButtons';
import { SURFACE, TABLE_BODY, TABLE_FOOT, TABLE_HEAD } from '../../../../theme/surfaceStyles';
import { withFieldHeight } from '../../../../theme/fieldStyles';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import InputDatePicker from '../../../utils/fields/DatePicker';
import PrintFontInput from '../../../utils/fields/PrintFontInput';
import PrintRowsInput from '../../../utils/fields/PrintRowsInput';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import httpService from '../../../services/httpService';
import { API_SOMITY_COLLECTION_SHEET_URL, API_SOMITY_DDL_URL } from '../../../services/apiRoutes';
import CollectionSheetPrint, {
  CollectionSheetRow,
  SomityInfo,
  balanceOf,
  money,
  relationWordOf,
  summarize,
  toNumber,
  withCode,
} from './CollectionSheetPrint';
import { useCashBankPaper } from '../cashbook/useCashBankPaper';
import { toCollectionSheetData } from '../../../utils/print-designer/papers/accountsPapers';

type SomityOption = { value: string; label: string };

const firstOfThisMonth = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1);
};

const pad = (n: number) => String(n).padStart(2, '0');

// The searchable somity box, drawn from the theme so it sits level with the
// branch and status boxes in every mode.
const somitySelectStyles = withFieldHeight({
  control: (base: any, state: any) => ({
    ...base,
    borderRadius: 'var(--control-radius)',
    backgroundColor: 'rgb(var(--c-surface))',
    borderColor: state.isFocused ? 'rgb(var(--c-primary))' : 'rgb(var(--c-border-strong))',
    boxShadow: 'none',
    fontSize: '0.875rem',
    '&:hover': { borderColor: 'rgb(var(--c-primary))' },
  }),
  menuPortal: (base: any) => ({ ...base, zIndex: 9999 }),
});

const CollectionSheet = (user: any) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const printRef = useRef<HTMLDivElement>(null);
  const branchDdlData = useSelector((state: any) => state.branchDdl);

  const [branchId, setBranchId] = useState('');
  const [somityList, setSomityList] = useState<SomityInfo[]>([]);
  const [somityId, setSomityId] = useState('');
  const [month, setMonth] = useState<Date | null>(firstOfThisMonth());
  const [typeId, setTypeId] = useState('1');
  const [rows, setRows] = useState<CollectionSheetRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [rowsPerPage, setRowsPerPage] = useState(0);
  const [fontSize, setFontSize] = useState(12);

  useEffect(() => {
    dispatch(getDdlProtectedBranch() as any);
    if (user?.user?.branch_id) setBranchId(String(user.user.branch_id));
  }, [dispatch, user?.user?.branch_id]);

  // The somities that have members in the chosen branch, as the old screen listed them.
  useEffect(() => {
    if (!branchId) return;
    let alive = true;
    httpService
      .get(API_SOMITY_DDL_URL, { params: { branch_id: branchId } })
      .then(({ data }) => {
        if (!alive) return;
        const list: SomityInfo[] = (Array.isArray(data?.data?.data) ? data.data.data : []).map((item: any) => ({
          ...item,
          id: String(item.id),
        }));
        setSomityList(list);
        setSomityId((current) => (list.some((s) => s.id === current) ? current : list[0]?.id ?? ''));
      })
      .catch(() => alive && setSomityList([]));
    return () => {
      alive = false;
    };
  }, [branchId]);

  const somityOptions = useMemo<SomityOption[]>(
    () => somityList.map((s) => ({ value: s.id, label: withCode(s.name, s.somity_id) })),
    [somityList],
  );
  const somity = somityList.find((s) => s.id === somityId);
  const statusOptions = [
    { id: '1', name: t('collectionSheet.opening') },
    { id: '2', name: t('collectionSheet.closing') },
  ];
  const total = useMemo(() => summarize(rows), [rows]);

  // Blade: "December-2026 (Opening)" and the somity's meeting day in that month.
  const monthTitle = month
    ? `${month.toLocaleString('en-US', { month: 'long' })}-${month.getFullYear()} (${
        typeId === '1' ? t('collectionSheet.opening') : t('collectionSheet.closing')
      })`
    : '';
  const reportDate = month
    ? `${pad(Number(somity?.collection_date) || 1)}/${pad(month.getMonth() + 1)}/${month.getFullYear()}`
    : '';

  const handleLoad = async () => {
    if (!branchId || !somityId || !month) {
      toast.info(t('collectionSheet.pickAll'));
      return;
    }

    setLoading(true);
    try {
      const { data } = await httpService.post(API_SOMITY_COLLECTION_SHEET_URL, {
        branch_id: branchId,
        somity_id: somityId,
        month_year: `${pad(month.getMonth() + 1)}/${month.getFullYear()}`,
        type_id: typeId,
      });
      setRows(Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : []);
    } catch (error: any) {
      setRows([]);
      toast.error(error?.response?.data?.message || t('collectionSheet.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setBranchId(user?.user?.branch_id ? String(user.user.branch_id) : '');
    setMonth(firstOfThisMonth());
    setTypeId('1');
    setRows([]);
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: t('collectionSheet.title'),
  });

  // The branch's saved somity_collection_sheet Paper Layout where there is one; CollectionSheetPrint where not.
  const paper = useCashBankPaper('somity_collection_sheet', t('collectionSheet.title'));
  const printWithPaper = () =>
    void paper.print(
      () =>
        toCollectionSheetData({
          rows,
          total,
          somity: somity ? withCode(somity.name, somity.somity_id) : '',
          monthLabel: monthTitle,
          reportDate,
        }),
      () => handlePrint(),
      { rowsPerPage: Number(rowsPerPage), fontSize: Number(fontSize) },
    );

  const labelClass = 'mb-1 block text-sm font-medium text-[rgb(var(--c-text))]';

  return (
    <div className="">
      <HelmetTitle title={t('collectionSheet.title')} />
      <div className="py-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="contents">
            <div className="contents [&>*]:min-w-[min(180px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full xl:[&>*]:min-w-[min(150px,100%)] [&>*]:flex-1">
              <div>
                <label className={labelClass}>{t('collectionSheet.branch')}</label>
                {branchDdlData?.isLoading ? <Loader /> : null}
                <BranchDropdown
                  value={branchId}
                  onChange={(event) => setBranchId(event.target.value)}
                  className="w-full font-medium text-sm p-2"
                  branchDdl={branchDdlData?.protectedData?.data || []}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="somity_id">{t('collectionSheet.somity')}</label>
                <Select<SomityOption>
                  inputId="somity_id"
                  isSearchable
                  options={somityOptions}
                  value={somityOptions.find((o) => o.value === somityId) ?? null}
                  onChange={(selected) => setSomityId(selected?.value ?? '')}
                  placeholder={t('collectionSheet.selectSomity')}
                  noOptionsMessage={() => t('collectionSheet.noSomity')}
                  styles={somitySelectStyles}
                  menuPortalTarget={document.body}
                />
              </div>

              <div>
                <label className={labelClass}>{t('collectionSheet.month')}</label>
                <InputDatePicker
                  setCurrentDate={setMonth}
                  className="font-medium text-sm w-full"
                  selectedDate={month}
                  setSelectedDate={setMonth}
                  month
                />
              </div>

              <div>
                <label className={labelClass}>{t('collectionSheet.status')}</label>
                <DropdownCommon
                  id="type_id"
                  name="type_id"
                  value={typeId}
                  onChange={(event) => setTypeId(event.target.value)}
                  className="w-full font-medium text-sm"
                  data={statusOptions}
                />
              </div>
            </div>
          </div>

          {/* Wraps instead of scrolling, so Print stays in reach on a phone. */}
          <div className="flex flex-wrap items-end gap-2 xl:ml-auto">
            <ButtonLoading onClick={handleLoad} buttonLoading={loading} label={t('collectionSheet.apply')} icon={<FiCheckSquare />} className="px-6" />
            <ButtonLoading onClick={handleReset} buttonLoading={false} label={t('collectionSheet.reset')} icon={<FiRefreshCcw />} className="px-4" />
            <div>
              <PrintRowsInput
                id="collection-sheet-rows"
                name="collection-sheet-rows"
                label=""
                value={String(rowsPerPage)}
                onChange={(event: any) => setRowsPerPage(Number(event.target.value) || 0)}
                type="text"
                className="font-medium text-sm w-20! text-center"
              />
            </div>
            <div>
              <PrintFontInput
                id="collection-sheet-font"
                name="collection-sheet-font"
                label=""
                value={String(fontSize)}
                onChange={(event: any) => setFontSize(Number(event.target.value) || 12)}
                type="text"
                className="font-medium text-sm w-20! text-center"
              />
            </div>
            <PrintButton onClick={printWithPaper} label={t('collectionSheet.print')} className="px-6" disabled={rows.length === 0} />
          </div>
        </div>
      </div>

      {loading && rows.length === 0 ? (
        <div className="py-12"><Loader /></div>
      ) : (
        <div className={`overflow-x-auto ${SURFACE}`}>
          <table className="w-full min-w-[900px] border-collapse text-sm" style={{ fontSize }}>
            <thead>
              <tr className={`${TABLE_HEAD} text-xs font-bold uppercase`}>
                <th className="w-10 px-2 py-3 text-center">#</th>
                <th className="px-3 py-3 text-left">{t('collectionSheet.memberDetails')}</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">{t('collectionSheet.totalSales')}</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">{t('collectionSheet.downPayment')}</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">{t('collectionSheet.prevColl')}</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">{t('collectionSheet.installment')}</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">{t('collectionSheet.thisMonth')}</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">{t('collectionSheet.balance')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgb(var(--c-border))] text-[rgb(var(--c-text))]">
              {rows.length > 0 ? (
                rows.map((row, index) => {
                  const balance = balanceOf(row);
                  const thisMonth = toNumber(row.this_month_collection);

                  return (
                    // A member who has paid off reads bold on a tint, as the old sheet marked it.
                    <tr key={`${row.coa4_id ?? ''}-${index}`} className={balance === 0 ? 'bg-primary/5 font-semibold' : TABLE_BODY}>
                      <td className="px-2 py-3 text-center">{index + 1}</td>
                      <td className="px-3 py-3 text-left">
                        {row.bangla ? <div className="sutonny-text text-[18px] leading-5">{withCode(row.bangla, row.idfr_code)}</div> : null}
                        <div>{withCode(row.name, row.idfr_code)}</div>
                        {row.father_bangla ? (
                          <div className="sutonny-text text-[18px] leading-5 text-[rgb(var(--c-text-muted))]">
                            {relationWordOf(row)} {row.father_bangla}
                          </div>
                        ) : null}
                        {row.mobile ? <div className="text-[rgb(var(--c-text-muted))]">{row.mobile}</div> : null}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">{money(row.sales)}</td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">{money(row.down_payment)}</td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">{money(row.previous_collection)}</td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">{money(row.installment)}</td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">{thisMonth ? money(thisMonth) : ''}</td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">{money(balance)}</td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">{t('collectionSheet.noData')}</td>
                </tr>
              )}
            </tbody>
            {rows.length > 0 ? (
              <tfoot className={TABLE_FOOT}>
                <tr>
                  <td colSpan={2} className="px-3 py-3 text-right">{t('collectionSheet.grandTotal')}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">{money(total.sales)}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">{money(total.downPayment)}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">{money(total.previous)}</td>
                  <td className="px-3 py-3"></td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">{total.thisMonth ? money(total.thisMonth) : ''}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">{money(total.balance)}</td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      )}

      <div className="hidden">
        <CollectionSheetPrint
          ref={printRef}
          rows={rows}
          somity={somity}
          monthTitle={monthTitle}
          reportDate={reportDate}
          rowsPerPage={rowsPerPage}
          fontSize={fontSize}
        />
      </div>
      {paper.node}
    </div>
  );
};

export default CollectionSheet;
