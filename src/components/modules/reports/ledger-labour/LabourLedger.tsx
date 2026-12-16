import { CARD, SURFACE, TABLE_BODY, TABLE_FOOT, TABLE_HEAD } from '../../../../theme/surfaceStyles';
import { FIELD_HEIGHT } from '../../../../theme/fieldStyles';
import { buttonClass } from '../../../../theme/buttonStyles';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import InputDatePicker from '../../../utils/fields/DatePicker';
import BranchDropdown from '../../../utils/utils-functions/BranchDropdown';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import { useDispatch, useSelector } from 'react-redux';
import { getDdlProtectedBranch } from '../../branch/ddlBranchSlider';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import dayjs from 'dayjs';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import { getLabourItems, getLabourLedger } from './labourLedgerSlice';
import LabourDropdown from '../../../utils/utils-functions/LabourDropdown';
import { formatDate } from '../../../utils/utils-functions/formatDate';
import { FiCheckSquare, FiFilter, FiRotateCcw } from 'react-icons/fi';
import { isUserFeatureEnabled } from '../../../utils/userFeatureSettings';

const LabourLedger = (user: any) => {
  type Entry = {
    vr_no: string;
    vr_date: string;
    coa4_name: string;
    note: string;
    qty: number;
    rate: number;
    total: number;
  };

  const { t } = useTranslation();
  const dispatch = useDispatch();
  const branchDdlData = useSelector((state) => state.branchDdl);
  const ledgerData = useSelector((state) => state.labourLedger);
  const labourItems = useSelector((state) => state.labourLedger.labourItems);
  const settings = useSelector((state: any) => state.settings);
  const useFilterMenuEnabled = isUserFeatureEnabled(settings, 'use_filter_parameter');

  const [dropdownData, setDropdownData] = useState<any[]>([]);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [tableData, setTableData] = useState<any[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [ledgerId, setLedgerAccount] = useState<number | null>(null);
  const [selectedLedgerLabel, setSelectedLedgerLabel] = useState('');
  const [labourId, setLabourId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [selectedLabourOption, setSelectedLabourOption] = useState<any>(null);
  const [filterOpen, setFilterOpen] = useState(false);

  useEffect(() => {
    dispatch(getDdlProtectedBranch());
    dispatch(getLabourItems());
    setBranchId(user.user.branch_id);
  }, []);

  useEffect(() => {
    setTableData(ledgerData?.labourExpenses?.data?.data || []);
  }, [ledgerData]);

  useEffect(() => {
    if (
      branchDdlData?.protectedData?.data &&
      branchDdlData?.protectedData?.transactionDate
    ) {
      const originalData = branchDdlData?.protectedData?.data || [];
      const finalData =
        originalData.length > 1
          ? [{ id: '', name: t('reportUiB.selectAll') }, ...originalData]
          : originalData;

      setDropdownData(finalData);

      const [day, month, year] =
        branchDdlData?.protectedData?.transactionDate.split('/');
      const parsedStartDate = new Date(Number(year), Number(month) - 1, Number('01'));
      const parsedEndDate = new Date(Number(year), Number(month) - 1, Number(day));

      setStartDate(parsedStartDate);
      setEndDate(parsedEndDate);
      setBranchId(user.user.branch_id);
    }
  }, [branchDdlData?.protectedData]);

  useEffect(() => {
    if (labourItems && labourItems.length > 0) {
      const first = labourItems[0];
      const option = { value: first.id, label: first.name };
      setSelectedLabourOption(option);
      setLabourId(option.value);
    }
  }, [labourItems]);

  const handleBranchChange = (e: any) => {
    setBranchId(e.target.value);
  };

  const handleStartDate = (e: any) => {
    setStartDate(e);
  };

  const handleEndDate = (e: any) => {
    setEndDate(e);
  };

  const handleActionButtonClick = () => {
    const startD = startDate ? dayjs(startDate).format('YYYY-MM-DD') : '';
    const endD = endDate ? dayjs(endDate).format('YYYY-MM-DD') : '';

    dispatch(
      getLabourLedger({
        branchId,
        ledgerId,
        labourId,
        startDate: startD,
        endDate: endD,
      }),
    );

    setFilterOpen(false);
  };

  const handleResetFields = () => {
    setLedgerAccount(null);
    setSelectedLedgerLabel('');
    setSelectedLabourOption(null);
    setLabourId(null);
    setFilterOpen(false);
  };

  const selectedLedgerOptionHandler = (option: any) => {
    setLedgerAccount(option?.value ? Number(option.value) : null);
    setSelectedLedgerLabel(option?.label || '');
  };

  const selectedLabourOptionHandler = (option: any) => {
    setLabourId(option.value);
    setSelectedLabourOption(option);
  };

  return (
    <div className="">
      <HelmetTitle title={'Labour Ledger'} />
      <div className="py-3">
        <div className={`gap-3 ${useFilterMenuEnabled ? 'flex flex-wrap items-center gap-3' : 'flex flex-wrap items-end'}`}>
          <div className={useFilterMenuEnabled ? 'relative shrink-0' : 'contents '}>
            {useFilterMenuEnabled && (
              <Button
                type="button"
                onClick={() => setFilterOpen((prev) => !prev)}
                className={buttonClass(filterOpen ? 'default' : 'outline', 'w-10 rounded text-sm')}
                title={t('uiLabel.Open filters')}
                aria-label={t('uiLabel.Open filters')}
              >
                <FiFilter size={16} />
              </Button>
            )}

            {(useFilterMenuEnabled ? filterOpen : true) && (
              <div
                className={
                  useFilterMenuEnabled
                    ? `absolute left-0 top-full z-1000 mt-2 w-[min(92vw,340px)] rounded-md ${CARD} p-4 shadow-2xl`
                    : 'contents'
                }
              >
                <div
                  className={
                    useFilterMenuEnabled
                      ? 'space-y-3'
                      : 'contents [&>*]:min-w-[min(180px,100%)] max-sm:[&>*:has(.react-datepicker-wrapper)]:min-w-[min(130px,100%)] max-sm:[&>*:not(:has(.react-datepicker-wrapper))]:basis-full xl:[&>*]:min-w-[min(150px,100%)] [&>*]:flex-1'
                  }
                >
                  <div>
                    <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                      {t('uiLabel.Select Branch')}
                    </label>
                    {branchDdlData.isLoading === true ? <Loader /> : ''}
                    <BranchDropdown
 onChange={handleBranchChange}
 value={branchId == null ? '' : String(branchId)}
 className="w-full font-medium text-sm p-2 "
 branchDdl={dropdownData}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                      {t('reportUiB.selectAccount')}
                    </label>
                    <DdlMultiline
 onSelect={selectedLedgerOptionHandler}
 className="w-full font-medium text-sm "
 acType={''}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                      {t('reportUiB.selectLabour')}
                    </label>
                    <LabourDropdown
 value={selectedLabourOption}
 onSelect={selectedLabourOptionHandler}
 className="w-full font-medium text-sm "
                    />
                  </div>

                  {useFilterMenuEnabled && (
                    <div>
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                        {t('uiLabel.Start Date')}
                      </label>
                      <InputDatePicker
                        onRange={(from, to) => {
                          setStartDate(from);
                          handleStartDate(from);
                          setEndDate(to);
                          handleEndDate(to);
                        }}
 setCurrentDate={handleStartDate}
 className="font-medium text-sm w-full "
 selectedDate={startDate}
 setSelectedDate={setStartDate}
                      />
                    </div>
                  )}

                  {useFilterMenuEnabled && (
                    <div>
                      <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                        {t('uiLabel.End Date')}
                      </label>
                      <InputDatePicker
 setCurrentDate={handleEndDate}
 className="w-full font-medium text-sm "
 selectedDate={endDate}
 setSelectedDate={setEndDate}
                      />
                    </div>
                  )}

                  <div
                    className={`flex gap-2 pt-1 ${
                      useFilterMenuEnabled
                        ? 'justify-end'
                        : 'hidden'
                    } ${useFilterMenuEnabled ? '' : 'md:col-span-2 xl:col-span-1'}`}
                  >
                    <ButtonLoading
                      onClick={handleActionButtonClick}
                      buttonLoading={buttonLoading}
                      label={t('uiLabel.Apply')}
                      icon={<FiCheckSquare />}
                      className="px-6"
                    />
                    <ButtonLoading
                      onClick={handleResetFields}
                      buttonLoading={false}
                      label={t('uiLabel.Reset')}
                      className="px-4"
                      icon={<FiRotateCcw />}
                    />

                  </div>
                </div>
              </div>
            )}
          </div>

            <div
              className={`${
                useFilterMenuEnabled
                  ? 'hidden min-w-[180px] flex-1 text-sm text-slate-600 md:block dark:text-slate-300'
                  : 'hidden'
              }`}
            >
              {t('uiLabel.Use the filter')}
            </div>

          {useFilterMenuEnabled ? (
            <div className="ml-auto flex flex-wrap items-end justify-end gap-2">
              {selectedLedgerLabel ? (
                <div className={`flex ${FIELD_HEIGHT} min-w-[220px] max-w-[320px] items-center rounded ${CARD} px-3 text-sm font-medium text-[rgb(var(--c-text))]`}>
                  <span className="truncate" title={selectedLedgerLabel}>{selectedLedgerLabel}</span>
                </div>
              ) : null}
              {selectedLabourOption?.label ? (
                <div className={`flex ${FIELD_HEIGHT} min-w-[220px] max-w-[320px] items-center rounded ${CARD} px-3 text-sm font-medium text-[rgb(var(--c-text))]`}>
                  <span className="truncate" title={selectedLabourOption.label}>{selectedLabourOption.label}</span>
                </div>
              ) : null}
              <ButtonLoading
                onClick={handleActionButtonClick}
                buttonLoading={buttonLoading}
                label={t('uiLabel.Run')}
                icon={<FiCheckSquare />}
                className="px-6"
              />
            </div>
          ) : (
            <>
              <div className="flex w-full flex-wrap items-end gap-2 xl:ml-auto xl:w-auto">
                <div className="min-w-[min(180px,100%)] flex-1">
                  <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                    {t('uiLabel.Start Date')}
                  </label>
                  <InputDatePicker
                    onRange={(from, to) => {
                      setStartDate(from);
                      handleStartDate(from);
                      setEndDate(to);
                      handleEndDate(to);
                    }}
 setCurrentDate={handleStartDate}
 className="w-full xl:w-30! font-medium text-sm "
 selectedDate={startDate}
 setSelectedDate={setStartDate}
                  />
                </div>
                <div className="min-w-[min(180px,100%)] flex-1">
                  <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
                    {t('uiLabel.End Date')}
                  </label>
                  <InputDatePicker
 setCurrentDate={handleEndDate}
 className="w-full xl:w-30! font-medium text-sm "
 selectedDate={endDate}
 setSelectedDate={setEndDate}
                  />
                </div>
                <div className="flex items-end gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
                  <ButtonLoading
                    onClick={handleActionButtonClick}
                    buttonLoading={buttonLoading}
                    label={t('uiLabel.Run')}
                    icon={<FiCheckSquare />}
                    className="px-6"
                  />
                  <ButtonLoading
                    onClick={handleActionButtonClick}
                    buttonLoading={buttonLoading}
                    label={t('uiLabel.Apply')}
                    className="px-6"
                    icon={<FiCheckSquare />}
                  />
                  <ButtonLoading
                    onClick={handleResetFields}
                    buttonLoading={false}
                    label={t('uiLabel.Reset')}
                    className="px-4"
                    icon={<FiRotateCcw />}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="overflow-y-auto">
        {/* ⚠️ THE SLICE SAYS `loading`, NOT `isLoading` -- reading the wrong key
            left the spinner permanently invisible and printed "No data found"
            while the request was still in flight. */}
        {ledgerData.loading && <Loader />}
        {Object.keys(tableData).length > 0 ? (
          Object.entries(tableData).map(([branchName, groupData]) => {
            const branchTotal = Object.values(groupData)
              .flat()
              .reduce((sum, item: Entry) => sum + (item.total || 0), 0);

            return (
              <div key={branchName}>
                <h2 className="ml-2 mt-6 text-lg font-bold text-indigo-600 dark:text-indigo-400">
                  {branchName}
                </h2>

                {Object.entries(groupData).map(([groupName, rawEntries]) => {
                  const entries = rawEntries as Entry[];
                  const groupTotal = entries.reduce(
                    (sum, item) => sum + (item.total || 0),
                    0,
                  );

                  return (
                    <div key={groupName} className="ml-2 mt-4">
                      <h3 className="mb-2 text-md font-semibold text-[rgb(var(--c-text))]">
                        {groupName}
                      </h3>
                      <div className="overflow-x-auto rounded-md border border-[rgb(var(--c-border))] shadow-sm">
                        <div className="min-w-[640px]">
                          <div className={`flex ${TABLE_HEAD} text-xs font-semibold uppercase sm:text-sm`}>
                            <div className="w-1/6 px-3 py-3 text-center">{t('uiLabel.SL')}</div>
                            <div className="w-1/6 px-3 py-3">{t('uiLabel.Vr No')}</div>
                            <div className="w-1/6 px-3 py-3">{t('uiLabel.Date')}</div>
                            <div className="w-1/6 px-3 py-3">{t('uiLabel.Description')}</div>
                            <div className="w-1/6 px-3 py-3 text-right">{t('uiLabel.Qty')}</div>
                            <div className="w-1/6 px-3 py-3 text-right">{t('uiLabel.Rate')}</div>
                            <div className="w-1/6 px-3 py-3 text-right">{t('uiLabel.Total')}</div>
                          </div>

                          <div className={`divide-y divide-[rgb(var(--c-border))] ${TABLE_BODY}`}>
                            {entries.map((item, idx) => (
                              <div
                                key={idx}
                                className="flex flex-wrap text-sm text-gray-700 transition-colors hover:bg-indigo-50 dark:text-gray-300 dark:hover:bg-gray-700 sm:flex-nowrap"
                              >
                                <div className="flex w-full items-center justify-center whitespace-nowrap px-3 py-2 sm:w-1/6">
                                  {idx + 1}
                                </div>
                                <div className="flex w-full items-center whitespace-nowrap px-3 py-2 sm:w-1/6">
                                  {item.vr_no}
                                </div>
                                <div className="flex w-full items-center whitespace-nowrap px-3 py-2 sm:w-1/6">
                                  {formatDate(item.vr_date)}
                                </div>
                                <div className="flex w-full flex-col whitespace-nowrap px-3 py-2 sm:w-1/6">
                                  <span className="block text-xs font-bold text-[rgb(var(--c-text-muted))]">
                                    {item.coa4_name}
                                  </span>
                                  <span className="wrap-break-word whitespace-normal text-xs text-[rgb(var(--c-text-muted))]">
                                    {item.note}
                                  </span>
                                </div>
                                <div className="flex w-full items-center justify-end whitespace-nowrap px-3 py-2 sm:w-1/6">
                                  {thousandSeparator(item.qty)}
                                </div>
                                <div className="flex w-full items-center justify-end whitespace-nowrap px-3 py-2 sm:w-1/6">
                                  {thousandSeparator(item.rate)}
                                </div>
                                <div className="flex w-full items-center justify-end whitespace-nowrap px-3 py-2 sm:w-1/6">
                                  {thousandSeparator(item.total)}
                                </div>
                              </div>
                            ))}

                            <div className={`flex border-t border-[rgb(var(--c-border))] ${TABLE_FOOT} text-sm`}>
                              <div className="w-4/5 px-3 py-2 text-right">{t('uiLabel.Total')}:</div>
                              <div className="w-1/5 px-3 py-2 text-right">
                                {thousandSeparator(groupTotal)}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                <div className={`ml-2 mt-2 flex rounded-md border-t border-[rgb(var(--c-border))] ${TABLE_FOOT} text-sm font-bold`}>
                  <div className="w-4/5 px-3 py-2 text-right">
                    {t('reportUiB.grandTotalFor', { branch: branchName })}
                  </div>
                  <div className="w-1/5 px-3 py-2 text-right">
                    {thousandSeparator(Number(branchTotal))}
                  </div>
                </div>
              </div>
            );
          })
        ) : !ledgerData.loading ? (
          <div className="mt-4 overflow-x-auto rounded-md border border-[rgb(var(--c-border))] shadow-sm">
            <div className={`min-w-[640px] ${SURFACE}`}>
              <div className="flex h-20 items-center justify-center text-sm text-[rgb(var(--c-text-muted))]">
                {t('uiLabel.No data found')}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default LabourLedger;
