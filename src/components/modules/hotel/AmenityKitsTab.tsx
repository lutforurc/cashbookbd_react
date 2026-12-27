import { iconButtonQuiet } from '../../../theme/buttonStyles';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { FiPlus, FiTrash2 } from 'react-icons/fi';

import { FIELD_LABEL } from '../../../theme/fieldStyles';
import ActionButtons from '../../utils/fields/ActionButton';
import InputElement from '../../utils/fields/InputElement';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';

import SetupShell from './SetupShell';
import ExpenseItemSelect, { ExpenseItem } from './amenity/ExpenseItemSelect';
import httpService from '../../services/httpService';
import { API_HOTEL_AMENITY_KIT_URL, API_HOTEL_ITEM_STOCK_URL } from '../../services/apiRoutes';
import { rowActionsWidth } from '../../utils/fields/RowActions';

/**
 * What a room of each kind is made up with -- §4.3.
 *
 * ⚠️ NOTHING HERE ISSUES ANYTHING. Soap, towels and tissue leave the store on
 * the Amenity Issue screen. What is written here is the STANDARD those issues
 * are measured against, and until somebody fills it in the variance report has
 * nothing to compare and says so. The screen has to lead with that, or the
 * first person to open it will expect saving a kit to move stock.
 *
 * ⚠️ A KIT LINE IS AN EXPENSE ITEM (Assets → Items, kind Expense) -- the same
 * catalogue the hotel buys and issues from -- not a shop product. A line saved
 * before that change shows as "pick again".
 *
 * ⚠️ PER ROOM AND PER GUEST ARE DIFFERENT NUMBERS, and choosing wrongly is the
 * one mistake this form can make quietly. A tissue box is per ROOM whether one
 * guest sleeps there or four; a towel is per GUEST. Get it backwards on a
 * four-bed dormitory and the expectation is four times what the room receives,
 * for ever, and the variance reads as theft.
 *
 * ⚠️ ONE KIT PER ROOM TYPE, which is why the room type cannot be changed on an
 * existing kit. Every expectation multiplies this list by nights and by guests;
 * two kits for one room type would double the whole column with nothing on
 * screen to show it.
 */

/** `name` is a translation key, translated where the list is drawn. */
const BASIS_OPTIONS = [
  { id: 'room', name: 'hotelUi.amenityKits.perRoom' },
  { id: 'guest', name: 'hotelUi.amenityKits.perGuest' },
];

type KitLine = {
  item_id: number | string;
  item_name: string;
  unit_name?: string | null;
  quantity: string;
  basis: string;
};

const blankLine = (): KitLine => ({
  item_id: '',
  item_name: '',
  unit_name: '',
  quantity: '',
  basis: 'room',
});

const blankKit = () => ({
  id: 0,
  room_type_id: '',
  name: '',
  notes: '',
  status: 1,
});

/** "Soap 2 per guest" -- what a line says in one line of a table. */
const lineWords = (line: any, t: TFunction) =>
  `${line.item_name ?? (line.item_id ? '#' + line.item_id : t('hotelUi.amenityKits.oldProduct'))} ${Number(line.quantity)}${
    line.unit_name ? ' ' + line.unit_name : ''
  } ${line.basis === 'guest' ? t('hotelUi.amenityKits.perGuestLower') : t('hotelUi.amenityKits.perRoomLower')}`;

const AmenityKitsTab = ({ branchId }: { branchId: number }) => {
  const { t } = useTranslation();
  const [rows, setRows] = useState<any[]>([]);
  const [roomTypes, setRoomTypes] = useState<any[]>([]);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmId, setConfirmId] = useState<number | null>(null);

  const [form, setForm] = useState<any>(null);
  const [lines, setLines] = useState<KitLine[]>([]);
  const [line, setLine] = useState<KitLine>(blankLine());
  /** Lines on the kit being edited that this form cannot carry -- see openEdit. */
  const [dropped, setDropped] = useState(0);
  const [items, setItems] = useState<ExpenseItem[]>([]);

  // The expense items a kit may name -- loaded once, searched as typed.
  useEffect(() => {
    httpService
      .get(`${API_HOTEL_ITEM_STOCK_URL}/items`, { params: { branch_id: branchId } })
      .then((res: any) => {
        const list = res?.data?.data?.data ?? res?.data?.data ?? [];
        setItems(Array.isArray(list) ? list : []);
      })
      .catch(() => setItems([]));
  }, [branchId]);

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const res = await httpService.get(API_HOTEL_AMENITY_KIT_URL, {
        params: { branch_id: branchId },
      });
      const data = res?.data?.data?.data ?? res?.data?.data ?? {};

      setRows(data.rows ?? []);
      setRoomTypes(data.room_types ?? []);
      setNote(data.note ?? '');
    } catch (error: any) {
      setRows([]);
      toast.error(error?.response?.data?.message || t('hotelUi.amenityKits.errReadKits'));
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    load();
  }, [load]);

  const set = (field: string) => (e: any) =>
    setForm((prev: any) => (prev ? { ...prev, [field]: e.target.value } : prev));

  /**
   * ⚠️ A room type that already has a kit is not offered for a NEW one -- the
   * save would replace the kit it has, which is not what "New" reads as. It is
   * still shown when that very kit is being edited, because otherwise the form
   * would open with its own room type missing.
   */
  const roomTypeOptions = useMemo(() => {
    const current = Number(form?.room_type_id ?? 0);

    return [
      // Without this the box would show the first room type while the form
      // still holds nothing, and Save would refuse a choice the user can see.
      { id: '', name: t('hotelUi.amenityKits.chooseRoomType') },
      ...roomTypes
        .filter((type: any) => !type.has_kit || type.id === current)
        .map((type: any) => ({
          id: type.id,
          name: t('hotelUi.amenityKits.holdsName', { name: type.name, n: type.capacity }),
        })),
    ];
  }, [roomTypes, form?.room_type_id, t]);

  const openNew = () => {
    setDropped(0);
    setForm(blankKit());
    setLines([]);
    setLine(blankLine());
  };

  const openEdit = (row: any) => {
    setForm({
      id: row.id,
      room_type_id: row.room_type_id,
      name: row.name,
      notes: row.notes ?? '',
      status: row.status,
    });
    // ⚠️ Counted so the form can SAY they are going. The save replaces the
    // whole list, and a line dropped without a word is one nobody picks again.
    setDropped((row.items ?? []).filter((item: any) => !item.item_id).length);
    setLines(
      // A line still on an old shop product has no item and cannot be saved
      // back; it is left off, and the kit is saved with what is picked again.
      (row.items ?? [])
        .filter((item: any) => item.item_id)
        .map((item: any) => ({
          item_id: item.item_id,
          item_name: item.item_name ?? '#' + item.item_id,
          unit_name: item.unit_name,
          quantity: String(item.quantity),
          basis: item.basis,
        })),
    );
    setLine(blankLine());
  };

  const addLine = () => {
    if (!line.item_id) {
      toast.error(t('hotelUi.amenityIssueForm.pickItem'));
      return;
    }

    if (!Number(line.quantity)) {
      toast.error(t('hotelUi.amenityIssueForm.howMany'));
      return;
    }

    // One product once. Two lines for the same soap -- one per room, one per
    // guest -- is not a richer standard; it is two expectations added together
    // that nobody can read apart. The server refuses it too.
    if (lines.some((row) => Number(row.item_id) === Number(line.item_id))) {
      toast.error(t('hotelUi.amenityKits.alreadyOnKit'));
      return;
    }

    setLines((prev) => [...prev, { ...line }]);
    setLine(blankLine());
  };

  const save = async () => {
    if (!form?.room_type_id) {
      toast.error(t('hotelUi.amenityKits.whichRoomType'));
      return;
    }

    if (!form?.name?.trim()) {
      toast.error(t('hotelUi.amenityKits.needsName'));
      return;
    }

    setSaving(true);

    try {
      const res = await httpService.post(`${API_HOTEL_AMENITY_KIT_URL}/store`, {
        branch_id: branchId,
        room_type_id: Number(form.room_type_id),
        name: form.name,
        notes: form.notes || null,
        status: Number(form.status ?? 1),
        items: lines.map((row) => ({
          item_id: Number(row.item_id),
          quantity: Number(row.quantity),
          basis: row.basis,
        })),
      });

      toast.success(res?.data?.message || t('uiLabel.Saved'));
      setForm(null);
      setLines([]);
      load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hotelUi.amenityKits.errSaveKit'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      const res = await httpService.post(`${API_HOTEL_AMENITY_KIT_URL}/delete/${id}`, {
        branch_id: branchId,
      });
      toast.success(res?.data?.message || t('hotelUi.amenityKits.removed'));
      load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('hotelUi.amenityKits.errRemove'));
    }
  };

  const columns = useMemo(
    () => [
      {
        key: 'room_type_name',
        header: t('uiLabel.Room type'),
        render: (row: any) => row.room_type_name ?? `#${row.room_type_id}`,
      },
      { key: 'name', header: t('hotelUi.amenityKits.kit') },
      {
        key: 'items',
        header: t('hotelUi.amenityKits.whatGoesIn'),
        render: (row: any) =>
          row.items?.length ? (
            <div className="flex flex-wrap gap-1">
              {row.items.map((item: any) => (
                <span
                  key={item.id}
                  className={`rounded px-1.5 py-0.5 text-xs ${
                    item.basis === 'guest'
                      ? 'bg-sky-100 text-sky-900 dark:bg-sky-500/25 dark:text-sky-50'
                      : 'bg-gray-100 text-gray-700 dark:bg-gray-700/50 dark:text-gray-200'
                  }`}
                >
                  {lineWords(item, t)}
                </span>
              ))}
            </div>
          ) : (
            // Not the same as "expects nothing" -- an empty kit is a standard
            // nobody has written yet, and the report names it rather than
            // reading it as a zero.
            <span className="text-amber-700 dark:text-amber-300">{t('hotelUi.amenityKits.nothingListed')}</span>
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
            handleEdit={openEdit}
            showDelete
            handleDelete={remove}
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
      noun={t('hotelUi.amenityKits.kit')}
      note={note}
      formOpen={form !== null}
      editing={!!form?.id}
      onNew={openNew}
      onCancel={() => setForm(null)}
      onSave={save}
      saving={saving}
      form={
        form && (
          <>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
              {/* ⚠️ Shown as a locked field once the kit exists, like the
                  charge type's code. A kit is keyed by its room type; letting
                  it move would replace whatever the other room type already
                  had, and leave this one behind. */}
              {form.id ? (
                <InputElement
                  id="kit_room_type_locked"
                  name="room_type_locked"
                  label={t('uiLabel.Room type')}
                  value={
                    roomTypes.find((type: any) => type.id === Number(form.room_type_id))?.name ??
                    `#${form.room_type_id}`
                  }
                  disabled
                  onChange={() => {}}
                  title={t('hotelUi.amenityKits.roomTypeLockedTitle')}
                />
              ) : (
                <DropdownCommon
                  id="kit_room_type"
                  name="room_type_id"
                  label={t('uiLabel.Room type')}
                  data={roomTypeOptions}
                  value={String(form.room_type_id ?? '')}
                  onChange={set('room_type_id')}
                  description={t('hotelUi.amenityKits.roomTypeHelp')}
                />
              )}
              <InputElement
                id="kit_name"
                name="name"
                label={t('uiLabel.Kit name')}
                placeholder={t('hotelUi.amenityKits.kitNamePh')}
                value={form.name}
                onChange={set('name')}
              />
              <InputElement
                id="kit_notes"
                name="notes"
                label={t('uiLabel.Note')}
                placeholder={t('uiLabel.Optional')}
                value={form.notes ?? ''}
                onChange={set('notes')}
              />
              <DropdownCommon
                id="kit_status"
                name="status"
                label={t('uiLabel.Status')}
                data={[
                  { id: 1, name: t('uiLabel.Active') },
                  { id: 0, name: t('uiLabel.Inactive') },
                ]}
                value={String(form.status ?? 1)}
                onChange={set('status')}
              />
            </div>

            <div className="mt-3 border-t border-[rgb(var(--c-border))] pt-3">
              <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-12">
                <div className="md:col-span-5">
                  {/* ⚠️ The one thing worth knowing about this box, and it is
                      not obvious: what a kit NAMES is what the report measures.
                      A product left off it is never counted as an amenity,
                      however much of it leaves the store. */}
                  <label
                    htmlFor="kitProduct"
                    className={`${FIELD_LABEL} cursor-help text-left text-sm decoration-dotted underline-offset-2 hover:underline`}
                    title={t('hotelUi.amenityKits.itemTitle')}
                  >
                    {t('uiLabel.Item')}
                  </label>
                  <ExpenseItemSelect
                    id="kitProduct"
                    items={items}
                    value={line.item_id || null}
                    onSelect={(item) =>
                      setLine((prev) => ({
                        ...prev,
                        item_id: item?.id ?? '',
                        item_name: item?.name ?? '',
                        unit_name: item?.unit_name ?? '',
                      }))
                    }
                  />
                </div>
                <div className="md:col-span-2">
                  <InputElement
                    id="kit_qty"
                    name="quantity"
                    type="number"
                    min={0}
                    label={t('uiLabel.How many')}
                    placeholder="1"
                    value={line.quantity}
                    onChange={(e: any) =>
                      setLine((prev) => ({ ...prev, quantity: e.target.value }))
                    }
                  />
                </div>
                <div className="md:col-span-3">
                  {/* The rule is on the LABEL rather than in a line under the
                      box. It is read once, by the person filling the kit in for
                      the first time, and a sentence that long under every row
                      of a repetitive form is read by nobody after that. */}
                  <label
                    htmlFor="kit_basis"
                    className={`${FIELD_LABEL} cursor-help text-left text-sm decoration-dotted underline-offset-2 hover:underline`}
                    title={t('hotelUi.amenityKits.basisTitle')}
                  >
                    {t('uiLabel.Counted')}
                  </label>
                  <DropdownCommon
                    id="kit_basis"
                    name="basis"
                    data={BASIS_OPTIONS.map((option) => ({ ...option, name: t(option.name) }))}
                    value={line.basis}
                    onChange={(e: any) => setLine((prev) => ({ ...prev, basis: e.target.value }))}
                  />
                </div>
                <div className="md:col-span-2">
                  <ButtonLoading
                    onClick={addLine}
                    label={t('uiLabel.Add to kit')}
                    variant="primary"
                    icon={<FiPlus size={16} />}
                  />
                </div>
              </div>

              {dropped ? (
                <p className="mt-2 text-xs leading-snug text-warning">
                  {dropped === 1
                    ? t('hotelUi.amenityKits.droppedOne')
                    : t('hotelUi.amenityKits.droppedMany', { n: dropped })}
                </p>
              ) : null}

              {lines.length ? (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[rgb(var(--c-border))] text-left">
                        <th className="py-1 pr-2">{t('uiLabel.Item')}</th>
                        <th className="py-1 pr-2 text-right">{t('uiLabel.How many')}</th>
                        <th className="py-1 pr-2">{t('uiLabel.Counted')}</th>
                        <th className="w-16 py-1 text-center">{t('hotelUi.amenityIssueForm.colOut')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.map((row, index) => (
                        <tr key={`${row.item_id}`} className="border-b border-[rgb(var(--c-border))]">
                          <td className="py-1 pr-2">{row.item_name}</td>
                          <td className="py-1 pr-2 text-right">
                            {Number(row.quantity)} {row.unit_name ?? ''}
                          </td>
                          <td className="py-1 pr-2">
                            {row.basis === 'guest' ? t('hotelUi.amenityKits.perGuest') : t('hotelUi.amenityKits.perRoom')}
                          </td>
                          <td className="py-1 text-center">
                            <button
                              type="button"
                              className={iconButtonQuiet('danger')}
                              onClick={() =>
                                setLines((prev) => prev.filter((_, i) => i !== index))
                              }
                              title={t('hotelUi.amenityKits.removeLine')}
                            >
                              <FiTrash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                  {/* Four words on screen, the reason behind them on hover. The
                      distinction matters -- an empty kit is a standard nobody
                      has written yet, not a standard of nothing -- but it is a
                      sentence somebody needs once, and it sat here under every
                      new kit being typed. */}
                  <span
                    className="cursor-help decoration-dotted underline underline-offset-2"
                    title={t('hotelUi.amenityKits.emptyTitle')}
                  >
                    {t('hotelUi.amenityKits.emptyKit')}
                  </span>
                </p>
              )}
            </div>
          </>
        )
      }
      columns={columns}
      rows={rows}
      loading={loading}
      emptyMessage={t('hotelUi.amenityKits.emptyMessage')}
      page={1}
      totalPages={1}
      onPageChange={() => {}}
    />
  );
};

export default AmenityKitsTab;
