import React, { useEffect, useMemo, useState } from 'react';
import { FIELD_HEIGHT_REM, FIELD_SELECT, withFieldHeight } from '../../../../theme/fieldStyles';
import Select from 'react-select';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { FaHouse, FaTrash } from 'react-icons/fa6';
import { FiCheckSquare } from 'react-icons/fi';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import Loader from '../../../../common/Loader';
import { Button, ButtonLoading, IconButton } from '../../../../pages/UiElements/CustomButtons';
import { ROW_ICON_CHIP } from '../../quotation/quotationShared';
import Table from '../../../utils/others/Table';
import httpService from '../../../services/httpService';
import { API_REPORT_GROUP_SETUP_URL } from '../../../services/apiRoutes';
import { Select as FormSelect } from '../../../utils/fields/FormControls';

type GroupItem = {
  id: number;
  name: string;
};

type SelectOption = {
  value: number;
  label: string;
};

const reportGroups = [
  { id: '1', labelKey: 'reportUiA.groupReport.operatingCost' },
  { id: '2', labelKey: 'reportUiA.groupReport.purchaseCost' },
];

const GroupReportSetup = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [groupId, setGroupId] = useState('');
  const [itemId, setItemId] = useState('');
  const [options, setOptions] = useState<GroupItem[]>([]);
  const [selectedItems, setSelectedItems] = useState<GroupItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadSetup = async (selectedGroup: string) => {
    if (!selectedGroup) {
      setOptions([]);
      setSelectedItems([]);
      setItemId('');
      return;
    }

    setLoading(true);
    try {
      const response = await httpService.get(`${API_REPORT_GROUP_SETUP_URL}/${selectedGroup}`);
      const data = response?.data?.data ?? response?.data ?? {};
      setOptions(Array.isArray(data.options) ? data.options : []);
      setSelectedItems(Array.isArray(data.selected) ? data.selected : []);
      setItemId('');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('reportUiA.groupReport.groupLoadFailed'));
      setOptions([]);
      setSelectedItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSetup(groupId);
  }, [groupId]);

  const handleAdd = async () => {
    if (!groupId) {
      toast.info(t('reportUiA.groupReport.selectGroupMsg'));
      return;
    }
    if (!itemId) {
      toast.info(t('reportUiA.groupReport.selectItemMsg'));
      return;
    }

    setSaving(true);
    try {
      const response = await httpService.post(`${API_REPORT_GROUP_SETUP_URL}/items`, {
        group_id: Number(groupId),
        item_id: Number(itemId),
      });
      const data = response?.data ?? {};
      if (data.success === false) {
        toast.info(data.message || t('reportUiA.groupReport.addFailed'));
        return;
      }
      toast.success(data.message || t('reportUiA.groupReport.added'));
      await loadSetup(groupId);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('reportUiA.groupReport.addFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (deleteId: number) => {
    if (!groupId) return;
    setDeletingId(deleteId);
    try {
      const response = await httpService.post(`${API_REPORT_GROUP_SETUP_URL}/items/delete`, {
        report_type: Number(groupId),
        delete_id: deleteId,
      });
      toast.success(response?.data?.message || t('reportUiA.groupReport.removed'));
      await loadSetup(groupId);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('reportUiA.groupReport.removeFailed'));
    } finally {
      setDeletingId(null);
    }
  };

  const availableOptions = options.filter(
    (option) => !selectedItems.some((selected) => Number(selected.id) === Number(option.id)),
  );
  const searchableOptions = useMemo<SelectOption[]>(
    () => availableOptions.map((option) => ({ value: Number(option.id), label: option.name })),
    [availableOptions],
  );
  const selectedOption = searchableOptions.find((option) => String(option.value) === String(itemId)) || null;
  const tableData = selectedItems.map((item, index) => ({
    ...item,
    sl_number: index + 1,
  }));
  const columns = [
    {
      key: 'sl_number',
      header: t('uiLabel.Sl. No'),
      headerClass: 'w-24 text-center',
      cellClass: 'text-center',
    },
    {
      key: 'name',
      header: t('uiLabel.Group Item'),
    },
    {
      key: 'action',
      header: t('uiLabel.Action'),
      width: '70px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (item: GroupItem) => (
        <div className="flex flex-nowrap items-center justify-center gap-2">
          <IconButton icon={<FaTrash className="h-4 w-4" />} tone="danger" className={ROW_ICON_CHIP} title={t('reportUiA.groupReport.removeItem', { name: item.name })} disabled={deletingId === item.id} onClick={() => handleDelete(item.id)} />
        </div>
      ),
    },
  ];

  return (
    <div className="">
      <HelmetTitle title={t('tabLabel.Add Group Report')} />
      <div className="py-3">

        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[240px] flex-1">
            <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
              {t('uiLabel.Select Group')}
            </label>
            <FormSelect
              value={groupId}
              onChange={(event) => setGroupId(event.target.value)}
              className={`${FIELD_SELECT} w-full px-3 text-sm font-medium`}
            >
              <option value="">{t('uiLabel.Select your group')}</option>
              {reportGroups.map((group) => <option key={group.id} value={group.id}>{t(group.labelKey)}</option>)}
            </FormSelect>
          </div>

          <div className="min-w-[280px] flex-[1.4]">
            <label className="mb-1 block text-sm font-medium text-[rgb(var(--c-text))]">
              {t('reportUiA.groupReport.selectGroupItem')}
            </label>
            <Select<SelectOption>
              value={selectedOption}
              onChange={(option) => setItemId(option ? String(option.value) : '')}
              options={searchableOptions}
              isClearable
              isSearchable
              isDisabled={!groupId || loading}
              placeholder={loading ? t('reportUiA.groupReport.loadingItems') : t('reportUiA.groupReport.selectGroupItemPlaceholder')}
              noOptionsMessage={() => (groupId ? t('reportUiA.groupReport.noGroupItem') : t('reportUiA.groupReport.selectGroupFirst'))}
              className="cash-react-select-container w-full"
              classNamePrefix="cash-react-select"
              styles={withFieldHeight({
                // The one height, in the units react-select understands.
                control: (base) => ({ ...base, minHeight: FIELD_HEIGHT_REM }),
              })}
              classNames={{
                control: (state) =>
                  // No height here: `min-h-10!` stood where the shared one now
                  // does, and an !important min-height beats an inline height, so
                  // this dropdown alone stood 40px beside 34px neighbours.
                  // White like every other dropdown (transparent let the grey page
                  // through); light grey only while it is disabled, as theirs are.
                  `rounded-none! border-stroke! ${state.isDisabled ? 'bg-gray-100!' : 'bg-white!'} text-sm! shadow-none! dark:border-strokedark! dark:bg-form-input! ${
                    state.isFocused ? 'border-blue-500! dark:border-blue-400!' : ''
                  }`,
                valueContainer: () => 'px-3! py-0!',
                input: () => 'text-[rgb(var(--c-text))]!',
                singleValue: () => 'text-[rgb(var(--c-text))]!',
                placeholder: () => 'text-[rgb(var(--c-placeholder))]!',
                menu: () => 'z-50! rounded-none! border! border-[rgb(var(--c-border))]! bg-[rgb(var(--c-surface))]!',
                option: (state) =>
                  `cursor-pointer! text-sm! ${
                    state.isSelected
                      ? 'bg-[rgb(var(--c-table-head))]!'
                      : state.isFocused
                        ? 'bg-[rgb(var(--c-page))]!'
                        : 'bg-[rgb(var(--c-surface))]!'
                  } text-[rgb(var(--c-text))]!`,
              }}
            />
          </div>

          <div className="ml-auto flex gap-2">
            <ButtonLoading
              onClick={handleAdd}
              disabled={saving || loading}
              buttonLoading={saving}
              label={t('uiLabel.Add')}
              icon={<FiCheckSquare />}
              className="px-6"
            />
            <ButtonLoading
              onClick={() => navigate('/dashboard')}
              buttonLoading={false}
              label={t('uiLabel.Home')}
              icon={<FaHouse />}
              className="px-5"
            />
          </div>
        </div>
      </div>

      <div className="overflow-y-auto">
        {loading ? <Loader /> : null}
        <Table
          columns={columns}
          data={tableData || []}
          noDataMessage={groupId ? t('reportUiA.groupReport.noItemsYet') : t('reportUiA.groupReport.selectGroupToView')}
        />
      </div>
    </div>
  );
};

export default GroupReportSetup;
