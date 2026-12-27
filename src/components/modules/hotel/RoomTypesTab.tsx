import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

import InputElement from '../../utils/fields/InputElement';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import ActionButtons from '../../utils/fields/ActionButton';

import SetupShell from './SetupShell';
import { roomTypeDelete, roomTypeList, roomTypeSave } from './hotelSetupSlice';
import { HotelRoomType, SaleMode } from './types';
import {
  SALE_MODE_OPTIONS,
  STATUS_OPTIONS,
  blankRoomType,
  money,
  needsSeatRent,
  needsWholeRent,
  numberOrNull,
} from './setupHelpers';
import { rowActionsWidth } from '../../utils/fields/RowActions';

/**
 * Room categories -- Standard, Deluxe, Suite, Dormitory.
 *
 * Every rent on this tab is a SUGGESTION. It is copied into the room form when
 * a type is chosen, and from that moment the room owns its own number: rooms
 * 101 and 102 can both be Deluxe and cost different money, which is exactly why
 * the price lives on the room.
 *
 * So changing 3,000 to 3,500 here reprices nothing. That is the point rather
 * than a shortcoming -- a type whose rent WAS the price would silently reprice
 * a whole hotel the moment somebody corrected a typo in it, and every bill
 * already printed against those rooms would stop reconciling. The screen says
 * so out loud, because somebody editing this number is very often trying to do
 * exactly the thing it will not do.
 */
const RoomTypesTab = ({ branchId }: { branchId: number }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<any>();
  const { roomTypes, loading, saving } = useSelector((state: any) => state.hotelSetup);

  const [page, setPage] = useState(1);
  const [form, setForm] = useState<HotelRoomType | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);

  const load = useCallback(() => {
    dispatch(roomTypeList({ branch_id: branchId, page, per_page: 10 }));
  }, [dispatch, branchId, page]);

  useEffect(() => {
    setPage(1);
  }, [branchId]);

  useEffect(() => {
    load();
  }, [load]);

  const set = (field: keyof HotelRoomType) => (e: any) =>
    setForm((prev) => (prev ? { ...prev, [field]: e.target.value } : prev));

  const saleMode: SaleMode = (form?.default_sale_mode ?? 'whole') as SaleMode;

  // The option lists live in setupHelpers in English; their names are drawn here.
  const saleModes = useMemo(
    () =>
      SALE_MODE_OPTIONS.map((o) => ({
        ...o,
        name: t(`hotelUi.roomTypes.saleMode.${o.id}`, { defaultValue: o.name }),
      })),
    [t],
  );
  const statuses = useMemo(
    () => STATUS_OPTIONS.map((o) => ({ ...o, name: t(`uiLabel.${o.name}`, { defaultValue: o.name }) })),
    [t],
  );

  const handleSave = async () => {
    if (!form) return;

    if (!form.name?.trim()) {
      toast.error(t('hotelUi.roomTypes.needsName'));
      return;
    }

    try {
      const result = await dispatch(
        roomTypeSave({
          ...form,
          branch_id: branchId,
          capacity: Number(form.capacity) || 1,
          default_seat_count: Number(form.default_seat_count) || 1,
          // Left empty stays empty rather than becoming a zero: a dormitory
          // never sold whole has no whole-room price, and a zero would read as
          // free on the first bill that used it.
          default_whole_rent: numberOrNull(form.default_whole_rent),
          default_seat_rent: numberOrNull(form.default_seat_rent),
        }),
      ).unwrap();

      // The server says whether any rooms were left at their own rent. That
      // sentence is the whole answer here and is shown as it arrived.
      toast.success(result.message, { autoClose: 6000 });
      setForm(form.id ? null : blankRoomType());
      load();
    } catch (error: any) {
      toast.error(String(error));
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const result = await dispatch(roomTypeDelete(id)).unwrap();
      toast.success(result.message);
      load();
    } catch (error: any) {
      toast.error(String(error));
    }
  };

  const columns = useMemo(
    () => [
      { key: 'serial_no', header: '#', headerClass: 'w-14 text-center', cellClass: 'text-center' },
      { key: 'name', header: t('uiLabel.Room type') },
      {
        key: 'capacity',
        header: t('hotelUi.roomTypes.holds'),
        headerClass: 'text-center',
        cellClass: 'text-center',
        render: (row: any) =>
          Number(row.capacity) === 1
            ? t('hotelUi.roomTypes.guestOne', { n: row.capacity })
            : t('hotelUi.roomTypes.guestMany', { n: row.capacity }),
      },
      {
        key: 'default_sale_mode',
        header: t('uiLabel.Sold'),
        render: (row: any) =>
          saleModes.find((o) => o.id === row.default_sale_mode)?.name ?? row.default_sale_mode,
      },
      {
        key: 'default_seat_count',
        header: t('hotelUi.roomTypes.beds'),
        headerClass: 'text-center',
        cellClass: 'text-center',
      },
      {
        key: 'default_whole_rent',
        header: t('hotelUi.roomTypes.wholeRoom'),
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (row: any) => money(row.default_whole_rent),
      },
      {
        key: 'default_seat_rent',
        header: t('hotelUi.roomTypes.perSeat'),
        headerClass: 'text-right',
        cellClass: 'text-right',
        render: (row: any) => money(row.default_seat_rent),
      },
      {
        key: 'vat_rate',
        header: t('uiLabel.VAT'),
        headerClass: 'text-right',
        cellClass: 'text-right',
        /**
         * ⚠️ NOT a form filler like the rents beside it -- this one is READ when
         * a night is billed. A rent is copied into a room and the room owns it
         * afterwards, because two Deluxes may be priced differently; tax is not
         * like that, it follows the category the revenue board defined.
         *
         * Nought is drawn as nought rather than as a dash: a room type nobody
         * has set a rate on bills at nothing, and that is worth seeing.
         */
        render: (row: any) =>
          Number(row.vat_rate) ? (
            <span className="text-black dark:text-white">{Number(row.vat_rate)}%</span>
          ) : (
            <span className="text-amber-700 dark:text-amber-300" title={t('hotelUi.roomTypes.noVatTitle')}>
              0%
            </span>
          ),
      },
      {
        key: 'rooms_count',
        header: t('uiLabel.Rooms'),
        headerClass: 'text-center',
        cellClass: 'text-center',
        render: (row: any) => row.rooms_count ?? 0,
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
            handleEdit={(r: any) => setForm({ ...r })}
            showDelete
            handleDelete={handleDelete}
            showConfirmId={confirmId}
            setShowConfirmId={setConfirmId}
          />
        ),
      },
    ],
    [confirmId, t, saleModes],
  );

  return (
    <SetupShell
      noun={t('hotelUi.roomTypes.noun')}
      // note="These rents fill the room form in. They are not prices — each room keeps its own, so editing a type here never repriced a room that already exists."
      note=""
      formOpen={form !== null}
      editing={!!form?.id}
      onNew={() => setForm(blankRoomType())}
      onCancel={() => setForm(null)}
      onSave={handleSave}
      saving={saving}
      form={
        form && (
          <>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
              <InputElement
                id="type_name"
                name="name"
                label={t('uiLabel.Room type')}
                placeholder={t('hotelUi.roomTypes.namePh')}
                value={form.name}
                onChange={set('name')}
              />
              <InputElement
                id="type_code"
                name="code"
                label={t('uiLabel.Short code')}
                placeholder="DLX"
                value={form.code ?? ''}
                onChange={set('code')}
              />
              <InputElement
                id="capacity"
                name="capacity"
                label={t('hotelUi.roomTypes.holdsGuests')}
                type="number"
                min={1}
                title={t('hotelUi.roomTypes.capacityTitle')}
                value={String(form.capacity ?? 1)}
                onChange={set('capacity')}
              />
              <DropdownCommon
                id="type_status"
                name="status"
                label={t('uiLabel.Status')}
                data={statuses}
                value={String(form.status)}
                onChange={set('status')}
              />
            </div>

            <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-4">
              <DropdownCommon
                id="default_sale_mode"
                name="default_sale_mode"
                label={t('uiLabel.How it is sold')}
                data={saleModes}
                value={saleMode}
                onChange={set('default_sale_mode')}
              />
              <InputElement
                id="default_seat_count"
                name="default_seat_count"
                label={t('hotelUi.roomTypes.bedsInRoom')}
                type="number"
                min={1}
                title={t('hotelUi.roomTypes.seatCountTitle')}
                value={String(form.default_seat_count ?? 1)}
                onChange={set('default_seat_count')}
              />
              <InputElement
                id="default_whole_rent"
                name="default_whole_rent"
                label={t('hotelUi.roomTypes.wholePerNight')}
                type="number"
                min={0}
                placeholder={needsWholeRent(saleMode) ? '3000' : t('hotelUi.roomTypes.notSoldWhole')}
                disabled={!needsWholeRent(saleMode)}
                value={String(form.default_whole_rent ?? '')}
                onChange={set('default_whole_rent')}
              />
              <InputElement
                id="default_seat_rent"
                name="default_seat_rent"
                label={t('hotelUi.roomTypes.seatPerNight')}
                type="number"
                min={0}
                placeholder={needsSeatRent(saleMode) ? '500' : t('hotelUi.roomTypes.notSoldBySeat')}
                disabled={!needsSeatRent(saleMode)}
                title={t('hotelUi.roomTypes.seatRentTitle')}
                value={String(form.default_seat_rent ?? '')}
                onChange={set('default_seat_rent')}
              />
              <InputElement
                id="vat_rate"
                name="vat_rate"
                label={t('uiLabel.VAT %')}
                type="number"
                min={0}
                max={100}
                placeholder="15"
                title={t('hotelUi.roomTypes.vatTitle')}
                value={String(form.vat_rate ?? '')}
                onChange={set('vat_rate')}
                description={t('hotelUi.roomTypes.vatHelp')}
              />
            </div>

            {/* ⚠️ Said out loud, because it is the opposite of the rents above
                it. A rent is a form filler -- change it and the rooms that
                exist keep their own. The VAT is read at billing time, so
                changing it changes what the NEXT bill is made at; bills already
                made keep the rate they were made at. */}
            <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
              {t('hotelUi.roomTypes.vatNote')}
            </p>

            <div className="mt-2">
              <InputElement
                id="type_description"
                name="description"
                label={t('uiLabel.Description')}
                placeholder={t('uiLabel.Optional')}
                value={form.description ?? ''}
                onChange={set('description')}
              />
            </div>

            {form.id && Number(form.rooms_count ?? 0) > 0 ? (
              <p className="mt-2 text-xs leading-snug text-warning">
                {t('hotelUi.roomTypes.roomsAlready', { n: form.rooms_count })}
              </p>
            ) : null}
          </>
        )
      }
      columns={columns}
      rows={roomTypes?.data ?? []}
      loading={loading}
      emptyMessage={t('hotelUi.roomTypes.emptyMessage')}
      page={page}
      totalPages={Math.ceil((roomTypes?.total ?? 0) / (roomTypes?.per_page || 10))}
      onPageChange={setPage}
    />
  );
};

export default RoomTypesTab;
