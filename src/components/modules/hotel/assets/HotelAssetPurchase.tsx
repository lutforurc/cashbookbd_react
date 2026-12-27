import { TABLE_HEAD } from '../../../../theme/surfaceStyles';
import { buttonClass, ICON_BUTTON_QUIET, iconButtonQuiet } from '../../../../theme/buttonStyles';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import {
  FiCreditCard,
  FiDollarSign,
  FiEdit2,
  FiList,
  FiPlus,
  FiPrinter,
  FiRefreshCcw,
  FiSave,
  FiTrash2,
  FiUser,
  FiX,
} from 'react-icons/fi';
import { FaUniversity } from 'react-icons/fa';

import HelmetTitle from '../../../utils/others/HelmetTitle';
import InputElement from '../../../utils/fields/InputElement';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import { ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import thousandSeparator from '../../../utils/utils-functions/thousandSeparator';
import httpService from '../../../services/httpService';
import {
  API_COAL3_ID_BY_L4_URL,
  API_HOTEL_ASSET_PURCHASE_ACCOUNTS_URL,
  API_HOTEL_ASSET_PURCHASE_ITEMS_URL,
  API_HOTEL_ASSET_PURCHASE_URL,
  API_PURCHASE_ADVANCE_URL,
} from '../../../services/apiRoutes';
import { FIELD_LABEL, FIELD_TEXTAREA } from '../../../../theme/fieldStyles';
import { VoucherPrintRegistry } from '../../vouchers/VoucherPrintRegistry';
import HotelVoucherList from '../payments/HotelVoucherList';

/**
 * Buying the things a hotel is furnished WITH -- beds, chairs, a generator.
 *
 * ⚠️ IT IS NUMBERED AS A PURCHASE. The invoice is given the Purchase Invoice
 * number (`4-...`) by the same backend generator every purchase uses, so its
 * number sits in the purchase series -- prefix, month segment and sequence.
 * Only the asset head it debits is new. Nothing here touches inventory, and no
 * product's quantity moves.
 *
 * ⚠️ CASH, BANK OR CREDIT -- three vouchers, the ordinary purchase form's three.
 * Cash and bank are `4-` purchases paid in full out of the till or a bank
 * account; credit is a `9-` Credit Purchase journal owed to the supplier's own
 * head, so the Supplier Ledger carries it and the payment screens settle it.
 * Discounting and part payment are not built, and stay DISABLED rather than
 * pretend.
 *
 * ⚠️ THE ITEM COMES FROM `asset_items`, NOT FROM products. An office chair is a
 * thing a hotel keeps, not something it resells, so it has no stock, no FIFO
 * layer and no place on the sales screens. The catalogue is its own small list,
 * filed under an asset category -- and that category is what decides the head
 * the line debits. The Accounts Head box above only filters the list; the
 * server reads each line's head from the item.
 *
 * ⚠️ OR AN EXPENSE ITEM -- meat, oil, soap. Picked under its expense head (Food
 * Management, Washing & Cleaning), it charges that head the day it is bought
 * and nothing else: not stock, not on the register. One bill may mix both
 * kinds; every line keeps its quantity on the server for a later issue screen.
 *
 * ⚠️ SAVING WRITES TO TWO PLACES. The voucher goes to the ledger (asset head
 * debited, cash credited), and the register gets ONE ROW PER THING bought -- two
 * chairs are two rows, because they are moved, sold and written off one at a
 * time.
 */

/** Cash, bank and credit are three vouchers, not three payment methods. */
const CASH_MODE = 'cash';
const BANK_MODE = 'bank';
const CREDIT_MODE = 'credit';
/**
 * Bought by a member of staff out of money handed to him beforehand (Purchase
 * Advance). A `9-` journal like credit -- no till moves on the day of the bill
 * -- but nobody is owed: the bill comes off what the employee holds.
 */
const ADVANCE_MODE = 'advance';

type Mode = typeof CASH_MODE | typeof BANK_MODE | typeof CREDIT_MODE | typeof ADVANCE_MODE;

const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

/** One row of the `asset_items` catalogue, as the dropdown hands it back. */
type AssetItem = {
  id: number;
  name: string;
  /** 'asset' goes on the register; 'expense' is charged and done. */
  kind: 'asset' | 'expense';
  unit: string;
  last_rate: number;
  category_name: string;
  head_name: string;
};

type Line = {
  id: number;
  itemId: number;
  itemName: string;
  kind: AssetItem['kind'];
  /** Where the line's money lands -- shown, never chosen. */
  headName: string;
  unit: string;
  quantity: string;
  rate: string;
};


const money = (value: number) => thousandSeparator(Number(value) || 0);

/** Boxes that only show a value: the disabled grey is the page's own colour here, so they vanished into it. */
const SHOWN_ONLY = 'disabled:bg-white! dark:disabled:bg-boxdark!';

const emptyLine = {
  itemId: '',
  itemName: '',
  kind: 'asset' as AssetItem['kind'],
  headName: '',
  unit: '',
  quantity: '',
  rate: '',
};

/** The line form's fields, taken from a catalogue row. */
const fromItem = (item: AssetItem | undefined) => ({
  itemName: item?.name ?? '',
  kind: item?.kind ?? ('asset' as AssetItem['kind']),
  headName: item?.head_name ?? '',
  unit: item?.unit ?? '',
});

const HotelAssetPurchase = () => {
  const { t } = useTranslation();

  // Assets -> Category -> List, but the value kept here is the ledger's: each
  // category nominates an asset head (`asset_coa4_id`), and that is what the
  // voucher debits.
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [accountHead, setAccountHead] = useState('');

  /** The catalogue, narrowed to the head chosen above. */
  const [items, setItems] = useState<AssetItem[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);

  const [line, setLine] = useState(emptyLine);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [rows, setRows] = useState<Line[]>([]);

  /** How the bill was settled -- and so which voucher the server writes. */
  const [mode, setMode] = useState<Mode>(CASH_MODE);
  const [bankList, setBankList] = useState<{ id: number; name: string }[]>([]);
  const [bankAccount, setBankAccount] = useState('');
  const [chequeNo, setChequeNo] = useState('');
  const [supplier, setSupplier] = useState<{ value: string; label: string } | null>(null);
  // Employee advance: who bought it, where, and what each of them holds.
  const [advanceStaff, setAdvanceStaff] = useState<{ id: number; name: string; balance: number }[]>([]);
  const [advanceEmployee, setAdvanceEmployee] = useState('');
  const [boughtFrom, setBoughtFrom] = useState('');

  const loadAdvanceStaff = () =>
    httpService
      .get(`${API_PURCHASE_ADVANCE_URL}/list`)
      .then((res: any) => {
        const body = res?.data;
        if (!body?.success) {
          toast.error(body?.message || t('hotelUi.assetPurchase.advanceReadFailed'));
          return;
        }
        setAdvanceStaff(body?.data?.data?.employees ?? []);
      })
      .catch(() => undefined);

  // Asked when the mode is chosen, and again after a save: the bill just
  // entered has changed what the employee holds.
  useEffect(() => {
    if (mode === ADVANCE_MODE) loadAdvanceStaff();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const advanceHeld =
    advanceStaff.find((one) => String(one.id) === advanceEmployee)?.balance ?? null;

  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  /** The number the server gave the voucher it just wrote, if any. */
  const [savedVoucher, setSavedVoucher] = useState('');
  // Kept after the banner is dismissed: Print still means "the one just saved".
  const [lastVoucher, setLastVoucher] = useState('');
  const [lastVoucherId, setLastVoucherId] = useState<number | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const printRegistryRef = useRef<any>(null);
  /** How that voucher was settled -- it decides which book the banner names. */
  const [savedMode, setSavedMode] = useState<Mode>(CASH_MODE);

  useEffect(() => {
    let cancelled = false;

    httpService
      .get(API_HOTEL_ASSET_PURCHASE_ACCOUNTS_URL)
      .then((res: any) => {
        if (cancelled) return;

        const list = res?.data?.data?.data ?? res?.data?.data ?? [];

        setCategories(
          Array.isArray(list)
            ? list.map((row: any) => ({ id: Number(row.value), name: row.label }))
            : [],
        );
      })
      .catch(() => {
        // The interceptor has already said what went wrong. An empty list is
        // what the screen shows either way, and it cannot save without a head.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  /** The company's bank accounts -- the Bank Account group (level 3, id 2), as Bank Payment lists them. */
  useEffect(() => {
    let cancelled = false;

    httpService
      .get(`${API_COAL3_ID_BY_L4_URL}2`)
      .then((res: any) => {
        if (cancelled) return;

        const list = res?.data?.data?.data ?? [];
        const banks = Array.isArray(list) ? list : [];

        setBankList(banks);
        // Most companies keep one bank; picking it saves the clerk a click.
        if (banks.length === 1) setBankAccount(String(banks[0].id));
      })
      .catch(() => {
        // The interceptor has already said what went wrong.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * The catalogue for the chosen head.
   *
   * ⚠️ REFETCHED WHEN THE HEAD CHANGES, because the list IS the head's items --
   * the dropdown is a filter over the catalogue, not a second free choice. A
   * line already added keeps its own head; only the next one follows the box.
   */
  useEffect(() => {
    if (!accountHead) {
      setItems([]);
      return;
    }

    let cancelled = false;
    setItemsLoading(true);

    httpService
      .get(API_HOTEL_ASSET_PURCHASE_ITEMS_URL, { params: { account: Number(accountHead) } })
      .then((res: any) => {
        if (cancelled) return;

        const list = res?.data?.data?.data ?? res?.data?.data ?? [];
        setItems(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        // The interceptor has already said what went wrong. An empty list is
        // what the screen shows either way.
      })
      .finally(() => {
        if (!cancelled) setItemsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accountHead]);

  const subtotal = useMemo(
    () => rows.reduce((sum, row) => sum + Number(row.quantity || 0) * Number(row.rate || 0), 0),
    [rows],
  );

  /**
   * ⚠️ ALL OR NOTHING. There is no discount and no part payment yet: cash and
   * bank pay the whole of it, credit pays none -- stated rather than left off,
   * so the panel still says what it is going to do.
   */
  const netTotal = round2(subtotal);
  const paidAmount = mode === CREDIT_MODE ? 0 : netTotal;
  const dueAmount = round2(netTotal - paidAmount);

  const addLine = () => {
    if (!line.itemId) {
      toast.error(t('hotelUi.assetPurchase.pickItem'));
      return;
    }

    if (!(Number(line.quantity) > 0)) {
      toast.error(t('hotelUi.assetPurchase.howMany'));
      return;
    }

    // The register gets one row per asset, so an asset is counted whole;
    // 2.5 kg of meat is a fine quantity for an expense item.
    if (line.kind === 'asset' && !Number.isInteger(Number(line.quantity))) {
      toast.error(t('hotelUi.assetPurchase.wholeUnits', { name: line.itemName }));
      return;
    }

    if (!Number(line.rate)) {
      toast.error(t('hotelUi.assetPurchase.whatRate'));
      return;
    }

    const row: Omit<Line, 'id'> = {
      itemId: Number(line.itemId),
      itemName: line.itemName,
      kind: line.kind,
      headName: line.headName,
      unit: line.unit,
      quantity: line.quantity,
      rate: line.rate,
    };

    if (editingId !== null) {
      setRows((prev) => prev.map((item) => (item.id === editingId ? { ...item, ...row } : item)));
      setEditingId(null);
    } else {
      setRows((prev) => [...prev, { ...row, id: Date.now() }]);
    }

    setLine(emptyLine);
  };

  /** Back into the form to be corrected. The row stays put, greyed, so the total does not jump. */
  const editLine = (row: Line) => {
    setLine({
      itemId: String(row.itemId),
      itemName: row.itemName,
      kind: row.kind,
      headName: row.headName,
      unit: row.unit,
      quantity: row.quantity,
      rate: row.rate,
    });
    setEditingId(row.id);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setLine(emptyLine);
  };

  const reset = () => {
    setRows([]);
    setLine(emptyLine);
    setEditingId(null);
    setNotes('');
    setAccountHead('');
    // The mode and the bank are habits of the desk, so they stay; who this
    // bill was owed to and its cheque belong to the bill just saved.
    setSupplier(null);
    setChequeNo('');
    setBoughtFrom('');
    // A fresh entry has no number yet, so the one just saved must leave the box.
    setSavedVoucher('');
  };

  const save = async () => {
    if (!accountHead) {
      toast.error(t('hotelUi.assetPurchase.chooseHead'));
      return;
    }

    if (!rows.length) {
      toast.error(t('hotelUi.assetPurchase.addLine'));
      return;
    }

    if (editingId !== null) {
      toast.error(t('hotelUi.assetPurchase.finishLine'));
      return;
    }

    if (mode === BANK_MODE && !bankAccount) {
      toast.error(t('hotelUi.assetPurchase.whichBank'));
      return;
    }

    if (mode === CREDIT_MODE && !supplier?.value) {
      toast.error(t('hotelUi.assetPurchase.chooseSupplier'));
      return;
    }

    if (mode === ADVANCE_MODE && !advanceEmployee) {
      toast.error(t('hotelUi.assetPurchase.chooseEmployee'));
      return;
    }

    setSaving(true);

    try {
      const res = await httpService.post(`${API_HOTEL_ASSET_PURCHASE_URL}/store`, {
        // The asset head the picked category nominates -- what the ledger writes.
        account: Number(accountHead),
        // No date: the server books it on the branch's transaction date.
        note: notes || null,
        mode,
        bank_account: mode === BANK_MODE ? Number(bankAccount) : null,
        cheque_no: mode === BANK_MODE ? chequeNo.trim() || null : null,
        supplier: mode === CREDIT_MODE ? Number(supplier?.value) : null,
        employee: mode === ADVANCE_MODE ? Number(advanceEmployee) : null,
        bought_from: mode === ADVANCE_MODE ? boughtFrom.trim() || null : null,
        // ⚠️ THE ITEM, NOT A TYPED NAME. The server reads the head from the
        // item's category and writes one register row per unit, so the id is
        // the only thing it needs besides the figures.
        rows: rows.map((row) => ({
          item_id: row.itemId,
          quantity: Number(row.quantity),
          rate: round2(Number(row.rate)),
        })),
      });

      // ⚠️ A refusal rides HTTP 200 with success:false, so the body has to be
      // read rather than the status. Same shape every other screen here reads.
      const body = res?.data;

      if (!body?.success) {
        toast.error(body?.message || t('hotelUi.payment.serverRefused'));
        return;
      }

      const saved = body?.data?.data ?? {};

      // Clear the form first, then put the number it was given back in the box.
      reset();
      setSavedVoucher(String(saved?.vr_no ?? ''));
      setLastVoucher(String(saved?.vr_no ?? ''));
      setLastVoucherId(Number(saved?.main_trx_id) || null);
      setSavedMode(mode);
      toast.success(t('hotelUi.payment.voucherSaved', { no: saved?.vr_no }));

      if (mode === ADVANCE_MODE) {
        const left = Number(saved?.advance_balance ?? 0);
        // Below zero the bill ran past the advance: the company owes him.
        if (left < 0) {
          toast.info(t('hotelUi.assetPurchase.overAdvance', { amount: money(Math.abs(left)) }));
        }
        loadAdvanceStaff();
      }
    } catch (error: any) {
      if (!error?.toastReported) {
        toast.error(error?.response?.data?.message || error?.message || t('hotelUi.payment.couldNotSave'));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <HelmetTitle title={t('hotelUi.assetPurchase.title')} />
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {t('hotelUi.assetPurchase.subtitle')}
          </p>
        </div>

        <div className="flex gap-2">
          <ButtonLoading
            onClick={() => setListOpen((open) => !open)}
            label={listOpen ? t('hotelUi.payment.hideList') : t('uiLabel.List')}
            variant="ghost"
            className="border border-[rgb(var(--c-border))] px-3"
            icon={<FiList size={16} />}
          />
          <ButtonLoading
            onClick={() =>
              lastVoucher
                ? printRegistryRef.current?.printVoucher({
                    vr_no: lastVoucher,
                    main_trx_id: lastVoucherId,
                  })
                : setListOpen(true)
            }
            label={lastVoucher ? t('hotelUi.payment.printNo', { no: lastVoucher }) : t('uiLabel.Print')}
            variant="ghost"
            className="border border-[rgb(var(--c-border))] px-3"
            icon={<FiPrinter size={16} />}
          />
        </div>
      </div>

      {/* An older voucher is reprinted from here; Print above is the one just
          written. */}
      {listOpen ? (
        <HotelVoucherList
          kind="asset"
          onClose={() => setListOpen(false)}
          onPrint={(row) => printRegistryRef.current?.printVoucher(row)}
        />
      ) : null}

      {/* The number the server gave the voucher just written. */}
      {savedVoucher ? (
        <div className="mb-3 flex items-center justify-between gap-3 rounded border border-success bg-success/10 px-3 py-2">
          <span className="text-sm font-medium text-black dark:text-white">
            {t('hotelUi.assetPurchase.savedVoucher')} <strong>{savedVoucher}</strong>.{' '}
            {savedMode === ADVANCE_MODE
              ? t('hotelUi.assetPurchase.savedAdvance')
              : savedMode === CREDIT_MODE
              ? t('hotelUi.assetPurchase.savedCredit')
              : savedMode === BANK_MODE
                ? t('hotelUi.assetPurchase.savedBank')
                : t('hotelUi.assetPurchase.savedCash')}
          </span>
          <button
            type="button"
            onClick={() => setSavedVoucher('')}
            aria-label={t('uiLabel.Dismiss')}
            className={ICON_BUTTON_QUIET}
          >
            <FiX size={16} />
          </button>
        </div>
      ) : null}

      {/* What head it lands on. No date box: the server books every voucher on
          the branch's transaction date. */}
      <div className="mb-3 grid grid-cols-1 gap-3 rounded border border-[rgb(var(--c-border))] p-3 md:grid-cols-2">
        <DropdownCommon
          id="accountHead"
          name="accountHead"
          label={`${t('uiLabel.Accounts Head')} *`}
          data={[{ id: '', name: t('hotelUi.assetPurchase.selectHead') }, ...categories]}
          value={accountHead}
          onChange={(e: any) => setAccountHead(e.target.value)}
          // description="Assets → Category → List. The voucher debits the head that category nominates — nothing here moves a product's quantity."
        />

        {/* ⚠️ Disabled on purpose: the number is the server's to give, and a box
            somebody could type one into would be a number the books do not have.
            It shows, read-only, the purchase number the server issued for the
            voucher just saved. */}
        <InputElement
          id="voucherNo"
          name="voucherNo"
          label={t('uiLabel.Voucher No')}
          value={savedVoucher}
          placeholder={t('hotelUi.assetPurchase.autoGenerated')}
          disabled
          className={SHOWN_ONLY}
          onChange={() => undefined}
        />
      </div>

      {/* What is being bought. */}
      <div className="mb-3 rounded border border-[rgb(var(--c-border))] p-3">
        <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <DropdownCommon
              id="itemId"
              name="itemId"
              label={`${t('hotelUi.assetPurchase.selectItem')} *`}
              data={[
                {
                  id: '',
                  name: !accountHead
                    ? t('hotelUi.assetPurchase.chooseHeadFirst')
                    : itemsLoading
                      ? t('hotelUi.assetPurchase.loading')
                      : items.length
                        ? t('hotelUi.assetPurchase.selectAnItem')
                        : t('hotelUi.assetPurchase.noItemsYet'),
                },
                ...items.map((item) => ({
                  id: item.id,
                  name: item.unit ? `${item.name} (${item.unit})` : item.name,
                })),
              ]}
              value={line.itemId}
              onChange={(e: any) => {
                const id = e.target.value;
                const picked = items.find((item) => String(item.id) === String(id));

                setLine((prev) => ({
                  ...prev,
                  itemId: id,
                  ...fromItem(picked),
                  // The last price paid is a starting figure, not a rule: the
                  // clerk overwrites it whenever this bill was dearer or cheaper.
                  rate: picked ? (picked.last_rate > 0 ? String(picked.last_rate) : '') : '',
                }));
              }}
              // description="The item decides where the cost lands — see its category above."
            />
          </div>

          <div className="md:col-span-2">
            <InputElement
              id="quantity"
              name="quantity"
              type="number"
              min={0}
              step="any"
              label={t('uiLabel.Quantity')}
              placeholder="0"
              value={line.quantity}
              onChange={(e: any) => setLine((prev) => ({ ...prev, quantity: e.target.value }))}
            />
          </div>

          <div className="md:col-span-2">
            <InputElement
              id="rate"
              name="rate"
              type="number"
              min={0}
              label={t('hotelUi.assetPurchase.rateTk')}
              placeholder="0.00"
              value={line.rate}
              onChange={(e: any) => setLine((prev) => ({ ...prev, rate: e.target.value }))}
            />
          </div>

          <div className="flex gap-2 md:col-span-3">
            <ButtonLoading
              onClick={addLine}
              label={editingId !== null ? t('hotelUi.assetPurchase.saveItem') : t('uiLabel.Add Item')}
              variant="primary"
              className="flex-1 whitespace-nowrap"
              icon={editingId !== null ? <FiEdit2 size={16} /> : <FiPlus size={16} />}
            />
            {editingId !== null ? (
              <ButtonLoading onClick={cancelEdit} label=" " icon={<FiX size={16} />} />
            ) : null}
          </div>
        </div>

        {/* No "new item" box here: the catalogue is kept in one place, Fixed
            Assets → Items, where an item is filed under its category or
            expense head on purpose rather than in the middle of a bill. */}
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className={`${TABLE_HEAD} text-xs uppercase`}>
              <tr>
                <th scope="col" className="w-[1%] whitespace-nowrap px-2 py-2 text-center">#</th>
                <th scope="col" className="px-2 py-2 text-left">{t('uiLabel.Item')}</th>
                <th scope="col" className="px-2 py-2 text-right">{t('uiLabel.Quantity')}</th>
                <th scope="col" className="px-2 py-2 text-right">{t('hotelUi.assetPurchase.rateTk')}</th>
                <th scope="col" className="px-2 py-2 text-right">{t('hotelUi.assetPurchase.totalTk')}</th>
                <th scope="col" className="w-20 px-2 py-2 text-center">{t('uiLabel.Action')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr
                  key={row.id}
                  className={
                    'border-b border-[rgb(var(--c-border))] ' +
                    (editingId === row.id
                      ? 'bg-blue-50 dark:bg-blue-950'
                      : 'text-gray-900 dark:text-[rgb(var(--c-text))]')
                  }
                >
                  <td className="w-[1%] whitespace-nowrap px-2 py-2 text-center">{String(index + 1).padStart(2, '0')}</td>
                  <td className="px-2 py-2">
                    <div className="font-medium">{row.itemName}</div>
                    {/* Where the money lands, and whether it becomes property
                        or is simply spent -- information, not a choice. */}
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      {row.headName}
                      {' · '}{row.kind === 'expense' ? t('uiLabel.Expense') : t('uiLabel.Asset')}
                    </div>
                  </td>
                  <td className="px-2 py-2 text-right">
                    {row.quantity}
                    {row.unit ? <span className="ml-1 text-xs text-gray-500">{row.unit}</span> : null}
                  </td>
                  <td className="px-2 py-2 text-right">{money(Number(row.rate))}</td>
                  <td className="px-2 py-2 text-right font-medium">
                    {money(round2(Number(row.quantity) * Number(row.rate)))}
                  </td>
                  <td className="px-2 py-2">
                    <div className="flex items-center justify-center gap-3">
                      <button
                        type="button"
                        aria-label={t('uiLabel.Edit item')}
                        title={t('hotelUi.assetPurchase.changeLine')}
                        onClick={() => editLine(row)}
                        className={iconButtonQuiet('edit')}
                      >
                        <FiEdit2 size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label={t('uiLabel.Remove item')}
                        title={t('hotelUi.assetPurchase.removeLine')}
                        onClick={() => {
                          setRows((prev) => prev.filter((item) => item.id !== row.id));
                          if (editingId === row.id) cancelEdit();
                        }}
                        className={iconButtonQuiet('danger')}
                      >
                        <FiTrash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-2 py-3 text-center text-xs text-gray-500 dark:text-gray-400"
                  >
                    {t('hotelUi.assetPurchase.nothingAdded')}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {/* Where the money came from, and who it went to. */}
        <div className="rounded border border-[rgb(var(--c-border))] p-3">
          <h2 className="mb-2 text-base font-semibold text-black dark:text-white">
            {t('uiLabel.Payment Details')}
          </h2>

          {/* ⚠️ Three vouchers, not three payment methods: each button decides
              the voucher the server writes -- see the note at the top. */}
          <div
            role="radiogroup"
            aria-label={t('hotelUi.payment.paymentMode')}
            className="mb-2 grid grid-cols-2 overflow-hidden rounded border border-[rgb(var(--c-border))] sm:grid-cols-4"
          >
            {[
              { value: CASH_MODE, label: t('uiLabel.Cash'), icon: <FiDollarSign size={16} /> },
              { value: BANK_MODE, label: t('uiLabel.Bank'), icon: <FaUniversity size={15} /> },
              { value: CREDIT_MODE, label: t('uiLabel.Credit'), icon: <FiCreditCard size={16} /> },
              { value: ADVANCE_MODE, label: t('uiLabel.Advance'), icon: <FiUser size={16} /> },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                role="radio"
                aria-checked={mode === item.value}
                onClick={() => setMode(item.value as Mode)}
                className={buttonClass(mode === item.value ? 'primary' : 'ghost', 'gap-2 text-sm')}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>

          <p className="mb-3 text-xs leading-snug text-gray-500 dark:text-gray-400">
            {mode === ADVANCE_MODE
              ? t('hotelUi.assetPurchase.modeAdvanceHelp')
              : mode === CREDIT_MODE
              ? t('hotelUi.assetPurchase.modeCreditHelp')
              : mode === BANK_MODE
                ? t('hotelUi.assetPurchase.modeBankHelp')
                : t('hotelUi.assetPurchase.modeCashHelp')}
          </p>

          <div className="grid grid-cols-1 gap-3">
            {mode === BANK_MODE ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <DropdownCommon
                  id="bankAccount"
                  name="bankAccount"
                  label={`${t('uiLabel.Bank Account')} *`}
                  data={[{ id: '', name: t('hotelUi.payment.selectBankAccount') }, ...bankList]}
                  value={bankAccount}
                  onChange={(e: any) => setBankAccount(e.target.value)}
                />
                <InputElement
                  id="chequeNo"
                  name="chequeNo"
                  label={t('uiLabel.Cheque No')}
                  placeholder={t('uiLabel.Optional')}
                  value={chequeNo}
                  onChange={(e: any) => setChequeNo(e.target.value)}
                />
              </div>
            ) : null}

            {mode === CREDIT_MODE ? (
              <div>
                <label htmlFor="supplier" className={FIELD_LABEL}>
                  {t('uiLabel.Supplier')} *
                </label>
                <DdlMultiline
                  id="supplier"
                  name="supplier"
                  placeholder={t('uiLabel.Select Supplier')}
                  acType={'3'}
                  value={supplier}
                  onSelect={(option: any) =>
                    setSupplier(
                      option ? { value: String(option.value), label: String(option.label) } : null,
                    )
                  }
                />
              </div>
            ) : null}

            {mode === ADVANCE_MODE ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <DropdownCommon
                    id="advanceEmployee"
                    name="advanceEmployee"
                    label={`${t('uiLabel.Employee')} *`}
                    data={[
                      { id: '', name: t('hotelUi.assetPurchase.selectEmployee') },
                      ...advanceStaff.map((one) => ({
                        id: one.id,
                        name: t('hotelUi.assetPurchase.employeeHolds', { name: one.name, amount: money(Number(one.balance)) }),
                      })),
                    ]}
                    value={advanceEmployee}
                    onChange={(e: any) => setAdvanceEmployee(e.target.value)}
                  />
                  {advanceHeld !== null && netTotal > Number(advanceHeld) ? (
                    <p className="mt-1 text-xs text-warning">
                      {t('hotelUi.assetPurchase.billOverAdvance', { amount: money(round2(netTotal - Number(advanceHeld))) })}
                    </p>
                  ) : null}
                </div>
                <InputElement
                  id="boughtFrom"
                  name="boughtFrom"
                  label={t('uiLabel.Bought from')}
                  placeholder={t('hotelUi.assetPurchase.shopName')}
                  value={boughtFrom}
                  onChange={(e: any) => setBoughtFrom(e.target.value)}
                />
              </div>
            ) : null}

            <InputElement
              id="paidAmount"
              name="paidAmount"
              label={t('hotelUi.assetPurchase.paymentAmountTk')}
              value={money(paidAmount)}
              disabled
              className={SHOWN_ONLY}
              onChange={() => undefined}
              description={
                mode === ADVANCE_MODE
                  ? t('hotelUi.assetPurchase.paidAdvanceHelp')
                  : mode === CREDIT_MODE
                  ? t('hotelUi.assetPurchase.paidCreditHelp')
                  : t('hotelUi.assetPurchase.paidFullHelp')
              }
            />

            <div>
              <label htmlFor="notes" className={FIELD_LABEL}>
                {t('uiLabel.Notes')}
              </label>
              <textarea
                id="notes"
                name="notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('hotelUi.assetPurchase.notePlaceholder')}
                className={`${FIELD_TEXTAREA} w-full px-3 py-2`}
              />
            </div>
          </div>
        </div>

        {/* What it adds up to. */}
        <div className="rounded border border-[rgb(var(--c-border))] p-3">
          <h2 className="mb-2 text-base font-semibold text-black dark:text-white">
            {t('uiLabel.Transaction Totals')}
          </h2>

          <div className="flex items-center justify-between py-1.5">
            <span className="text-sm text-gray-500 dark:text-gray-400">{t('hotelUi.assetPurchase.subtotalTk')}</span>
            <span className="font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
              {money(subtotal)}
            </span>
          </div>

          {/* ⚠️ No discount yet, and it is not merely unbuilt: a discount is a
              third ledger leg, and where it goes is a bookkeeping decision
              nobody has made. Zero, and not typeable, until it is. */}
          <div className="flex items-center justify-between py-1.5">
            <span className="text-sm text-gray-500 dark:text-gray-400">{t('hotelUi.assetPurchase.discountTk')}</span>
            <span className="text-sm text-gray-400 dark:text-gray-500">
              {t('hotelUi.assetPurchase.discountNotBuilt')}
            </span>
          </div>

          <div className="my-1 border-t border-[rgb(var(--c-border))]" />

          <div className="flex items-center justify-between py-1.5">
            <span className="text-base font-semibold text-black dark:text-white">
              {t('hotelUi.assetPurchase.netTotalTk')}
            </span>
            <span className="text-lg font-semibold text-black dark:text-white">
              {money(netTotal)}
            </span>
          </div>

          <div className="flex items-center justify-between py-1.5">
            <span className="text-sm text-gray-500 dark:text-gray-400">{t('hotelUi.assetPurchase.paidAmountTk')}</span>
            <span className="font-medium text-gray-900 dark:text-[rgb(var(--c-text))]">
              {money(paidAmount)}
            </span>
          </div>

          <div className="flex items-center justify-between py-1.5">
            <span className="text-sm text-gray-500 dark:text-gray-400">{t('hotelUi.assetPurchase.dueAmountTk')}</span>
            <span className="font-semibold text-amber-600 dark:text-amber-400">
              {money(dueAmount)}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-3 flex justify-end gap-2">
        <ButtonLoading
          onClick={reset}
          label={t('uiLabel.Reset')}
          variant="ghost"
          className="border border-[rgb(var(--c-border))] px-3"
          icon={<FiRefreshCcw size={16} />}
        />
        <ButtonLoading
          onClick={save}
          buttonLoading={saving}
          label={saving ? t('hotelUi.payment.saving') : t('hotelUi.assetPurchase.saveTransaction')}
          variant="primary"
          disabled={saving}
          className="px-4"
          icon={<FiSave size={16} />}
        />
      </div>

      {/* The same papers the ledger prints from -- this bill's included. */}
      <div className="hidden">
        <VoucherPrintRegistry ref={printRegistryRef} rowsPerPage={20} fontSize={11} />
      </div>
    </div>
  );
};

export default HotelAssetPurchase;
