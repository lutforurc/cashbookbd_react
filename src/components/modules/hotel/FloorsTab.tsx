import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

import InputElement from '../../utils/fields/InputElement';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import ActionButtons from '../../utils/fields/ActionButton';

import SetupShell from './SetupShell';
import { buildingDdl, floorDelete, floorList, floorSave } from './hotelSetupSlice';
import { HotelFloor } from './types';
import { STATUS_OPTIONS, blankFloor } from './setupHelpers';
import { rowActionsWidth } from '../../utils/fields/RowActions';

/**
 * Floors within a building. Optional throughout.
 *
 * A resort of scattered cottages never opens this tab, and its rooms carry no
 * floor at all. That is deliberate: a floor invented to fill the gap is a floor
 * the floor-plan grid would then have to draw.
 *
 * The building cannot be changed once a floor exists. Moving one would move
 * every room on it, and those room numbers might already be taken in the
 * destination -- which the database would refuse halfway through the move.
 * Rooms are moved one at a time on the Rooms tab, where a clash is visible.
 */
const FloorsTab = ({ branchId }: { branchId: number }) => {
  const dispatch = useDispatch<any>();
  const { t } = useTranslation();
  const { floors, buildingOptions, loading, saving } = useSelector((state: any) => state.hotelSetup);

  const [page, setPage] = useState(1);
  const [buildingFilter, setBuildingFilter] = useState<string>('');
  const [form, setForm] = useState<HotelFloor | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);

  const load = useCallback(() => {
    dispatch(
      floorList({
        branch_id: branchId,
        page,
        per_page: 10,
        building_id: buildingFilter || undefined,
      }),
    );
  }, [dispatch, branchId, page, buildingFilter]);

  useEffect(() => {
    dispatch(buildingDdl({ branch_id: branchId }));
    setBuildingFilter('');
    setPage(1);
  }, [dispatch, branchId]);

  useEffect(() => {
    load();
  }, [load]);

  const set = (field: keyof HotelFloor) => (e: any) =>
    setForm((prev) => (prev ? { ...prev, [field]: e.target.value } : prev));

  const buildingChoices = useMemo(
    () => (buildingOptions ?? []).map((b: any) => ({ id: b.value, name: b.label })),
    [buildingOptions],
  );

  const handleSave = async () => {
    if (!form) return;

    if (!form.building_id) {
      toast.error(t('hotelUi.floors.chooseBuilding'));
      return;
    }

    if (!form.name?.trim()) {
      toast.error(t('hotelUi.floors.needsName'));
      return;
    }

    try {
      const result = await dispatch(floorSave({ ...form })).unwrap();
      toast.success(result.message);
      // Keeps the building, clears the name: floors are added a stack at a
      // time, and re-choosing the same block for each one is pure friction.
      setForm(form.id ? null : blankFloor(form.building_id));
      load();
    } catch (error: any) {
      toast.error(String(error));
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const result = await dispatch(floorDelete(id)).unwrap();
      toast.success(result.message);
      load();
    } catch (error: any) {
      toast.error(String(error));
    }
  };

  const columns = useMemo(
    () => [
      { key: 'serial_no', header: '#', headerClass: 'w-14 text-center', cellClass: 'text-center' },
      {
        key: 'building',
        header: t('uiLabel.Building'),
        render: (row: any) => row.building?.name ?? '—',
      },
      { key: 'name', header: t('uiLabel.Floor') },
      {
        key: 'floor_no',
        header: t('uiLabel.Level'),
        headerClass: 'text-center',
        cellClass: 'text-center',
        render: (row: any) => row.floor_no ?? 0,
      },
      {
        key: 'rooms_count',
        header: t('uiLabel.Rooms'),
        headerClass: 'text-center',
        cellClass: 'text-center',
        render: (row: any) => row.rooms_count ?? 0,
      },
      {
        key: 'status',
        header: t('uiLabel.Status'),
        headerClass: 'text-center',
        cellClass: 'text-center',
        render: (row: any) =>
          Number(row.status) === 1 ? (
            <span className="text-success">{t('uiLabel.Active')}</span>
          ) : (
            <span className="text-gray-400">{t('uiLabel.Inactive')}</span>
          ),
      },
      {
        key: 'action',
        header: t('uiLabel.Action'),
        width: rowActionsWidth(2),
        headerClass: 'text-center',
        cellClass: 'text-center',
        render: (row: any) => (
          <ActionButtons
            row={row}
            showEdit
            handleEdit={(r: any) => setForm({ ...r, building_id: r.building_id })}
            showDelete
            handleDelete={handleDelete}
            showConfirmId={confirmId}
            setShowConfirmId={setConfirmId}
          />
        ),
      },
    ],
    [confirmId, t],
  );

  return (
    <SetupShell
      noun={t('uiLabel.Floor')}
      // note="Optional. Cottages and single-storey blocks need none — leave this tab empty and the rooms simply carry no floor."
      note=""
      toolbar={
        <div className="w-56">
          <DropdownCommon
            id="building_filter"
            name="building_filter"
            label={t('uiLabel.Building')}
            data={[{ id: '', name: t('hotelUi.floors.allBuildings') }, ...buildingChoices]}
            value={buildingFilter}
            onChange={(e: any) => {
              setBuildingFilter(e.target.value);
              setPage(1);
            }}
          />
        </div>
      }
      formOpen={form !== null}
      editing={!!form?.id}
      onNew={() => setForm(blankFloor(buildingFilter ? Number(buildingFilter) : null))}
      onCancel={() => setForm(null)}
      onSave={handleSave}
      saving={saving}
      form={
        form && (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
            <DropdownCommon
              id="building_id"
              name="building_id"
              label={t('uiLabel.Building')}
              data={[{ id: '', name: t('uiLabel.Choose a building') }, ...buildingChoices]}
              value={form.building_id ? String(form.building_id) : ''}
              onChange={(e: any) =>
                setForm({ ...form, building_id: e.target.value ? Number(e.target.value) : null })
              }
              // Changing it here would take every room on the floor with it,
              // into numbers that may already be taken over there.
              className={form.id ? 'pointer-events-none opacity-60' : ''}
              description={form.id ? t('hotelUi.floors.cannotMove') : undefined}
            />
            <InputElement
              id="floor_name"
              name="name"
              label={t('uiLabel.Floor name')}
              placeholder={t('hotelUi.floors.namePlaceholder')}
              value={form.name}
              onChange={set('name')}
            />
            <InputElement
              id="floor_no"
              name="floor_no"
              label={t('uiLabel.Level')}
              type="number"
              placeholder="0"
              title={t('hotelUi.floors.levelHint')}
              value={String(form.floor_no ?? 0)}
              onChange={set('floor_no')}
            />
            <DropdownCommon
              id="floor_status"
              name="status"
              label={t('uiLabel.Status')}
              data={STATUS_OPTIONS}
              value={String(form.status)}
              onChange={set('status')}
            />
          </div>
        )
      }
      columns={columns}
      rows={floors?.data ?? []}
      loading={loading}
      emptyMessage={t('hotelUi.floors.empty')}
      page={page}
      totalPages={Math.ceil((floors?.total ?? 0) / (floors?.per_page || 10))}
      onPageChange={setPage}
    />
  );
};

export default FloorsTab;
