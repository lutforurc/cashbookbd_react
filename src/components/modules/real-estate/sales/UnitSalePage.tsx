import { useTranslation } from 'react-i18next';
import { SURFACE, TABLE_HEAD, TABLE_BODY, TABLE_FOOT } from '../../../../theme/surfaceStyles';
import LogoLoader from '../../../../common/Loader/LogoLoader';
import React, { useEffect, useMemo, useRef, useState } from "react";
import { FIELD_CHECKBOX } from '../../../../theme/fieldStyles';
import {
  FiLock,
  FiEdit2,
  FiCheck,
  FiX,
  FiPlus,
  FiTrash2,
  FiArrowLeft,
  FiSave,
} from "react-icons/fi";

import DdlMultiline from "../../../utils/utils-functions/DdlMultiline";
import BuildingUnitDropdown from "../../../utils/utils-functions/BuildingUnitDropdown";
import BuildingParkingDropdown from "../../../utils/utils-functions/BuildingParkingDropdown";
import BuildingUnitChargesDropdown from "../../../utils/utils-functions/BuildingUnitChargesDropdown";
import InputElement from "../../../utils/fields/InputElement";
import InputDatePicker from "../../../utils/fields/DatePicker";
import HelmetTitle from "../../../utils/others/HelmetTitle";
import { ButtonLoading } from "../../../../pages/UiElements/CustomButtons";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  fetchSaleForEdit,
  storeSalePricing,
  updateSalePricing,
} from "./unitSaleSlice";
import { SaleEditGuards } from "./types";
import routes from "../../../services/appRoutes";
import { unitDdl } from "../units/unitSlice";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import DropdownCommon from "../../../utils/utils-functions/DropdownCommon";
import { UNIT_SALE_PAYMENT_MODES } from "../../../constant/constant/variables";
import httpService from "../../../services/httpService";
import { API_UNIT_SALE_CUSTOMER_NOMINEES_URL } from "../../../services/apiRoutes";
import { formatMobile, useMobileFormat } from "../../../utils/utils-functions/mobileFormat";
import { Button } from '../../../../pages/UiElements/CustomButtons';
import { Input } from '../../../utils/fields/FormControls';

/* ================= TYPES ================= */

type ChargeType = "UNIT_PRICE" | "PARKING" | "CUSTOM";
type EditMode = "LOCKED" | "EDITABLE";

type LinkedTo =
  | { kind: "unit"; label: string; unitId: number }
  | { kind: "parking"; label: string; parkingId: number }
  | null;

type ChargeEffect = "+" | "-";

type PriceItem = {
  id: number;
  type: ChargeType;
  title: string;
  effect?: ChargeEffect;
  linkedTo: LinkedTo;
  amount: number;
  note?: string;
  editMode: EditMode;
};

/** One person on the buyer's nominee list, as the customer screen saved them. */
type CustomerNominee = {
  id: number;
  name: string;
  relation: string | null;
  mobile: string | null;
  national_id: string | null;
  /** The buyer's own default, offered here and overridable per property. */
  share_percentage: string | number | null;
  priority_order: number | null;
};

/** What this sale says about one of them: ticked, and for how much. */
type NomineePick = {
  checked: boolean;
  share: string;
};

/* ================= HELPERS ================= */

const formatAmount = (n: number) =>
  `${n < 0 ? "-" : ""}${Math.abs(n).toLocaleString("en-US")}`;

const calculateTotal = (items: PriceItem[]) =>
  items.reduce((sum, it) => {
    if (it.effect === "-") return sum - Math.abs(it.amount);
    return sum + Math.abs(it.amount);
  }, 0);

const safeNumber = (v: any) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Size x rate rarely lands on a whole taka (1,229.6 sqft at 203.32 gives
 * 249,999.6). Money here is billed, receipted and reported in whole taka, so
 * the paisa is dropped at the point the figure is born rather than rounded away
 * later in each report -- that way the lines still add up to the total shown.
 */
const wholeTaka = (size: number, rate: number) => Math.floor(size * rate);

/**
 * "wife" reads as Wife, "grand father" as Grand Father. Relations are stored as
 * the dropdown's own lowercase values, which is right for a stored value and
 * wrong on a line somebody reads.
 */
const titleCase = (value?: string | null) =>
  (value ?? "")
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

/**
 * The date as the server takes it.
 *
 * Built from the local parts rather than toISOString(), which converts to UTC
 * first and hands back yesterday for anything before 6am here.
 */
const isoDate = (date: Date | null) =>
  date
    ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
      date.getDate(),
    ).padStart(2, "0")}`
    : null;

/** "2026-01-20" from the server, as a Date the picker can hold. */
const parseDate = (value?: string | null) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

/* ================= PAGE ================= */

/**
 * Pricing a flat, and correcting one already priced.
 *
 * The same screen does both: an edit is the same set of charges being typed
 * again, and a second screen for it would drift from this one the first time a
 * charge type changed. What differs is what is allowed to move. The buyer and
 * the flat are printed on papers the buyer already holds -- the allotment
 * letter, the booking form, the money receipt -- so in edit mode they are shown
 * and not touched, and correcting either is a cancellation rather than an edit.
 * The money taken so far is not touched here either; that lives on the payment
 * screens, and this one only says how much has come in so the total is not set
 * below it.
 */
export default function UnitSalePage() {
  const { t } = useTranslation();
  const { loading } = useSelector((state: any) => state.unitSale ?? { loading: false });
  const mobileFormat = useMobileFormat();

  // A sale id in the path is what puts this screen into edit mode. Reached from
  // the sold-units report, which is where a wrong figure is noticed.
  const { id } = useParams();
  const saleId = Number(id) || 0;
  const isEdit = saleId > 0;

  const [saleLoading, setSaleLoading] = useState(false);
  const [guards, setGuards] = useState<SaleEditGuards | null>(null);
  const [saleDate, setSaleDate] = useState<Date | null>(null);

  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [selectedUnit, setSelectedUnit] = useState<any>(null);
  const [selectedParking, setSelectedParking] = useState<any>(null);

  const [items, setItems] = useState<PriceItem[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftValue, setDraftValue] = useState("");

  const [chargeType, setChargeType] = useState<any>(null);
  const [chargeAmount, setChargeAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState<string>("CASH");
  const [checkNumber, setCheckNumber] = useState<string>("");
  const [bankName, setBankName] = useState<string>("");
  const [branchName, setBranchName] = useState<string>("");
  const [moneyReceipt, setMoneyReceipt] = useState<string>("");

  // ✅ NEW: Booking money state (separate from chargeAmount)
  const [bookingMoney, setBookingMoney] = useState<string>("");
  const [note, setNote] = useState<string>("");

  /* ================= NOMINEES =================
     Who the buyer leaves THIS property to. The list of people comes off the
     customer, but the choice is made per sale: one buyer holding three flats
     may leave each of them to somebody different. */
  const [customerNominees, setCustomerNominees] = useState<CustomerNominee[]>([]);
  const [nomineePicks, setNomineePicks] = useState<Record<number, NomineePick>>({});
  const [nomineesLoading, setNomineesLoading] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();

  /**
   * Fills the screen from the sale being corrected.
   *
   * The customer, unit and parking come back as the dropdown options they were
   * picked from, so they drop straight into the state a fresh selection would
   * have set — which is how the read-only boxes print their labels without a
   * second lookup, and how the parking dropdown opens showing what is on the
   * sale today.
   */
  useEffect(() => {
    if (!isEdit) return;

    let cancelled = false;
    setSaleLoading(true);

    (dispatch as any)(fetchSaleForEdit(saleId))
      .unwrap()
      .then((data: any) => {
        if (cancelled) return;

        const sale = data?.sale ?? {};

        setSelectedCustomer(sale.customer ?? null);
        setSelectedUnit(sale.unit ?? null);
        setSelectedParking(sale.parking ?? null);
        setNote(sale.note ?? "");
        setSaleDate(parseDate(sale.sale_date));
        setGuards(data?.guards ?? null);

        setItems(
          (Array.isArray(sale.items) ? sale.items : []).map((item: any) => ({
            ...item,
            // Decimal columns come back as strings, and the total is added up
            // from these.
            amount: safeNumber(item.amount),
          })),
        );
      })
      .catch((message: string) =>
        cancelled ? null : toast.error(message || t('unitSalePage.loadFailed')),
      )
      .finally(() => {
        if (!cancelled) setSaleLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isEdit, saleId]);

  /**
   * Loads the buyer's nominee list whenever the buyer changes.
   *
   * Nothing is ticked to begin with. The customer screen's list is an address
   * book, not a decision about this property, and pre-ticking it would put
   * people on a booking form nobody chose to put there.
   */
  useEffect(() => {
    // Not part of an edit. Who a flat is left to is named against the property
    // from the sold-units report, which is also where it is changed afterwards
    // -- and most buyers decide long after the booking money is taken.
    if (isEdit) return;

    const coa4Id = selectedCustomer?.value;

    setNomineePicks({});

    if (!coa4Id) {
      setCustomerNominees([]);
      return;
    }

    let cancelled = false;
    setNomineesLoading(true);

    (async () => {
      try {
        const response = await httpService.get(
          `${API_UNIT_SALE_CUSTOMER_NOMINEES_URL}${coa4Id}/nominees`,
        );
        // foundData() wraps twice: { data: { data: <payload> } }.
        const list = response?.data?.data?.data?.available ?? [];
        if (!cancelled) setCustomerNominees(Array.isArray(list) ? list : []);
      } catch {
        // A customer with no nominees answers 404, and so does one whose branch
        // never captures them. Neither is an error worth a toast on a screen
        // whose job is the pricing.
        if (!cancelled) setCustomerNominees([]);
      } finally {
        if (!cancelled) setNomineesLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedCustomer?.value]);

  const toggleNominee = (id: number, nominee: CustomerNominee) =>
    setNomineePicks((prev) => {
      const next = { ...prev };

      if (next[id]?.checked) {
        delete next[id];
        return next;
      }

      next[id] = {
        checked: true,
        // The customer-level share as the starting point; the buyer decides
        // per property, and most of the time it is the same figure.
        share:
          nominee.share_percentage === null || nominee.share_percentage === ""
            ? ""
            : String(nominee.share_percentage),
      };

      return next;
    });

  const setNomineeShare = (id: number, share: string) =>
    setNomineePicks((prev) =>
      prev[id] ? { ...prev, [id]: { ...prev[id], share } } : prev
    );

  const pickedNominees = useMemo(
    () =>
      customerNominees
        .filter((n) => nomineePicks[n.id]?.checked)
        .map((n, index) => ({
          nominee_id: n.id,
          share_percentage: nomineePicks[n.id]?.share?.trim()
            ? Number(nomineePicks[n.id].share)
            : null,
          // The order they are ticked in on screen is the order they print in.
          priority_order: index + 1,
        })),
    [customerNominees, nomineePicks]
  );

  /** Only the shares actually filled in; a blank is a nomination, not a zero. */
  const shareTotal = useMemo(
    () =>
      pickedNominees.reduce(
        (sum, n) => sum + (n.share_percentage === null ? 0 : n.share_percentage),
        0
      ),
    [pickedNominees]
  );

  /* ================= UNIT ================= */

  const onUnitSelect = (option: any | null) => {
    if (!option) {
      setSelectedUnit(null);
      setItems([]);
      return;
    }

    setSelectedUnit(option);

    const size = Number(option.label_0 || 0);
    const rate = Number(option.label_1 || 0);
    const amount = wholeTaka(size, rate);

    setItems((prev) => {
      const exists = prev.find((x) => x.type === "UNIT_PRICE");

      if (exists) {
        return prev.map((x) =>
          x.type === "UNIT_PRICE"
            ? {
              ...x,
              linkedTo: {
                kind: "unit",
                label: option.label,
                unitId: option.value,
              },
              amount,
              note: `Size: ${size} × ${rate}`,
            }
            : x
        );
      }

      return [
        {
          id: Date.now(),
          type: "UNIT_PRICE",
          title: "Unit Price",
          effect: "+",
          linkedTo: {
            kind: "unit",
            label: option.label,
            unitId: option.value,
          },
          amount,
          note: `Auto: ${size} × ${rate}`,
          editMode: "LOCKED",
        },
      ];
    });
  };

  /* ============ PRESELECT UNIT (from Flat Layout → Sale / Booking) ============
     FlatLayout navigates here with { unitId, unitNo } in the router state. The
     unit dropdown loads options by search, and the price row needs the option's
     size/rate — so look the unit up by its number and select the full option. */

  const preselectedUnitId = (location.state as any)?.unitId;
  const preselectedUnitNo = (location.state as any)?.unitNo;
  const preselectHandled = useRef(false);

  useEffect(() => {
    if (preselectHandled.current || !preselectedUnitId) return;
    preselectHandled.current = true;

    (async () => {
      try {
        const response = await (dispatch as any)(
          unitDdl(String(preselectedUnitNo ?? "")),
        ).unwrap();

        const list = Array.isArray(response)
          ? response
          : Array.isArray(response?.data)
            ? response.data
            : [];

        const match =
          list.find((o: any) => String(o.value) === String(preselectedUnitId)) ??
          list.find((o: any) => String(o.label) === String(preselectedUnitNo));

        if (match) onUnitSelect(match);
      } catch {
        // Leave the dropdown empty — the user can still pick the unit manually.
      }
    })();
  }, [preselectedUnitId, preselectedUnitNo]);

  /* ================= PARKING ================= */

  const onParkingSelect = (option: any | null) => {
    if (!option) {
      setSelectedParking(null);
      setItems((p) => p.filter((x) => x.type !== "PARKING"));
      return;
    }

    setSelectedParking(option);

    const size = Number(option.label_0 || 0);
    const rate = Number(option.label_1 || 0);
    const amount = wholeTaka(size, rate);

    setItems((prev) => {
      const exists = prev.find((x) => x.type === "PARKING");

      if (exists) {
        return prev.map((x) =>
          x.type === "PARKING"
            ? {
              ...x,
              linkedTo: {
                kind: "parking",
                label: option.label,
                parkingId: option.value,
              },
              amount,
              note: `Auto: ${size} × ${rate}`,
            }
            : x
        );
      }

      return [
        ...prev,
        {
          id: Date.now() + 1,
          type: "PARKING",
          title: "Parking",
          effect: "+",
          linkedTo: {
            kind: "parking",
            label: option.label,
            parkingId: option.value,
          },
          amount,
          note: `Auto: ${size} × ${rate}`,
          editMode: "LOCKED",
        },
      ];
    });
  };
  const removeParking = () => {
    setSelectedParking(null);
    setItems((p) => p.filter((x) => x.type !== "PARKING"));
  };
  /* ================= CUSTOM CHARGE ================= */

  const addCustomCharge = () => {
    if (!chargeType) {
      toast.info(t('unitSalePage.selectChargeFirst'));
      return;
    }

    if (!chargeAmount) {
      toast.info(t('unitSalePage.enterAmount'));
      return;
    }

    // Whole taka only, here as everywhere else on this page: 100.99 is 100.
    const amt = Math.floor(safeNumber(chargeAmount));
    if (amt <= 0) {
      toast.info(t('unitSalePage.amountGtZero'));
      return;
    }

    setItems((prev) => {
      const exists = prev.find(
        (x) => x.type === "CUSTOM" && x.title === chargeType.label
      );

      // If already exists → update
      if (exists) {
        return prev.map((x) =>
          x.id === exists.id
            ? {
              ...x,
              amount: Math.abs(amt),
              effect: chargeType.label_2 === "-" ? "-" : "+",
            }
            : x
        );
      }

      // Else add new
      return [
        ...prev,
        {
          id: Date.now(),
          type: "CUSTOM",
          title: chargeType.label,
          effect: chargeType.label_2 === "-" ? "-" : "+",
          linkedTo: null,
          amount: Math.abs(amt),
          editMode: "EDITABLE",
        },
      ];
    });

    setChargeType(null);
    setChargeAmount("");
  };

  /* ================= INLINE EDIT ================= */

  const startEdit = (it: PriceItem) => {
    if (it.editMode !== "EDITABLE") return;
    setEditingId(it.id);
    setDraftValue(String(it.amount));
  };

  const saveEdit = (it: PriceItem) => {
    const val = Math.floor(Number(draftValue));
    if (Number.isNaN(val) || val <= 0) return;

    setItems((p) => p.map((x) => (x.id === it.id ? { ...x, amount: Math.abs(val) } : x)));
    setEditingId(null);
  };

  /* ================= TOTAL / DUE ================= */

  const total = useMemo(() => calculateTotal(items), [items]);

  const bookingAmt = useMemo(() => {
    const n = safeNumber(bookingMoney);
    return n < 0 ? 0 : Math.floor(n); // INT field in DB
  }, [bookingMoney]);

  const due = useMemo(() => Math.max(total - bookingAmt, 0), [total, bookingAmt]);

  /* ================= API ================= */
  const showBankFields = paymentMode === "CHEQUE" || paymentMode === "BANK_TRANSFER";

  const apiPayload = {
    customer: selectedCustomer,
    unit: selectedUnit,
    parking: selectedParking,

    // ✅ NEW
    payment_mode: paymentMode,
    receipt_no: moneyReceipt || null,
    booking_amt: bookingAmt,
    note: note || null,

    // ✅ only if cheque
    reference_no: showBankFields ? checkNumber : null,
    bank_name: showBankFields ? bankName : null,
    branch_name: showBankFields ? branchName : null,

    // Who inherits this property. Empty is allowed: plenty of bookings are
    // signed before the buyer has settled on a nominee, and the sold-units
    // report is where one is added afterwards.
    nominees: pickedNominees,

    items: items.map((it) => ({
      id: it.id,
      type: it.type,
      title: it.title,
      effect: it.effect,
      linkedTo: it.linkedTo,
      amount: it.amount,
      note: it.note ?? null,
      editMode: it.editMode,
    })),

    total,
    due, // optional (frontend convenience)
  };

  /**
   * Sends back only what an edit is allowed to move.
   *
   * The buyer and the flat are deliberately absent from the payload: the server
   * reads both off the sale, so a screen holding the wrong ones cannot put them
   * on the books. Booking money is absent for the same reason from the other
   * side -- money that changed hands is corrected where it was taken.
   */
  const submitEdit = async () => {
    if (loading) return;

    if (!items.length) {
      toast.info(t('unitSalePage.needOneLine'));
      return;
    }

    const received = guards?.received ?? 0;

    // Said here as well as on the server: the clerk should learn it while the
    // figure is still in front of them, not after the save is attempted.
    if (received > 0 && total < received) {
      toast.info(
        t('unitSalePage.totalBelowReceived', { amount: formatAmount(received) }),
      );
      return;
    }

    const response: any = await dispatch(
      updateSalePricing({
        saleId,
        payload: {
          parking: selectedParking,
          items: items.map((it) => ({
            id: it.id,
            type: it.type,
            title: it.title,
            effect: it.effect,
            linkedTo: it.linkedTo,
            amount: it.amount,
            note: it.note ?? null,
            editMode: it.editMode,
          })),
          total,
          sale_date: isoDate(saleDate),
          note: note || null,
        },
      }) as any,
    );

    if (updateSalePricing.fulfilled.match(response)) {
      toast.success(response?.payload?.message || t('unitSalePage.updated'));
      // Back to where the wrong figure was spotted, with the corrected one on it.
      navigate(routes.real_estate_sold_units);
    } else {
      toast.error(response?.payload || t('unitSalePage.updateFailed'));
    }
  };

  const submitToApi = async () => {
    if (loading) return; // ✅ block double click

    if (!selectedCustomer || !selectedUnit) {
      toast.info(t('unitSalePage.selectCustomerUnit'));
      return;
    }

    if (!bookingAmt || bookingAmt < 0 || Number.isNaN(bookingAmt)) {
      toast.info(t('unitSalePage.bookingZero'));
      return;
    }

    if (bookingAmt > total) {
      toast.info(t('unitSalePage.bookingOverTotal'));
      return;
    }

    // The same two rules the server enforces, said here so the clerk is not
    // told after the voucher has been attempted. A share left blank is a
    // nomination whose division is left to law, which is allowed.
    const shared = pickedNominees.filter((n) => n.share_percentage !== null);
    if (shared.length && shareTotal > 100) {
      toast.info(t('unitSalePage.sharesOver', { n: shareTotal }));
      return;
    }
    if (shared.length && shared.length === pickedNominees.length && Math.abs(shareTotal - 100) > 0.01) {
      toast.info(
        t('unitSalePage.sharesNot100', { n: shareTotal }),
      );
      return;
    }

    const response: any = await dispatch(storeSalePricing(apiPayload) as any);


    if (storeSalePricing.fulfilled.match(response)) {
      // Prefer the structured vr_no over the message text, which is only a
      // sentence the API happens to phrase this way today.
      const vrNo = response?.payload?.data?.data?.vr_no;
      toast.success(
        vrNo
          ? t('unitSalePage.vrNo', { no: vrNo })
          : response?.payload?.message || t('unitSalePage.saved'),
      );

      // ✅ clear only the table part + inputs
      setItems([]);
      // The customer stays selected for the next flat, so their nominee list
      // stays loaded -- but the ticks do not: the next sale is a fresh decision.
      setNomineePicks({});
      setBookingMoney("");
      setChargeType(null);
      setChargeAmount("");
      setEditingId(null);
      setDraftValue("");
      setNote("");
      setMoneyReceipt("");
      setPaymentMode("CASH");
      setCheckNumber("");
      setBankName("");
      setBranchName("");
    } else {
      // A failed save is an error, not a notice: toast.info renders it in the
      // same blue style as a success.
      toast.error(response?.payload || t('unitSalePage.saveFailed'));
    }
  };

  const onPaymentModeChange = (v: string) => {
    setPaymentMode(v);

    if (v !== "CHEQUE" && v !== "BANK_TRANSFER") {
      setCheckNumber("");
      setBankName("");
      setBranchName("");
    }
  };


  /* ================= UI ================= */

  const itemTitle = (it: PriceItem) =>
    it.type === "UNIT_PRICE"
      ? t('unitSalePage.itemUnitPrice')
      : it.type === "PARKING"
        ? t('unitSalePage.itemParking')
        : it.title;

  const linkedText = (l: LinkedTo) =>
    !l
      ? "-"
      : l.kind === "unit"
        ? t('unitSalePage.linkedUnit', { label: l.label })
        : t('unitSalePage.linkedParking', { label: l.label });

  const paid = isEdit ? guards?.received ?? 0 : bookingAmt;
  const dueShown = isEdit ? Math.max(total - (guards?.received ?? 0), 0) : due;

  return (
    <div className="mx-auto">
      <HelmetTitle title={isEdit ? t('unitSalePage.editTitle') : t('unitSalePage.title')} />

      <div className="mb-3">
        <h1 className="text-base font-semibold text-gray-900 dark:text-[rgb(var(--c-text))]">
          {isEdit ? t('unitSalePage.editTitle') : t('unitSalePage.title')}
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {isEdit
            ? `${t('unitSalePage.editSubtitle')}${guards?.vr_no ? ` · ${t('unitSalePage.vrNo', { no: guards.vr_no })}` : ""}`
            : t('unitSalePage.subtitle')}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* LEFT: the form, in the order a sale is made. */}
        <div className="lg:col-span-5 xl:col-span-4">
          <div className={`overflow-hidden rounded-lg border border-[rgb(var(--c-border))] ${SURFACE}`}>
            <Section n={1} title={t('unitSalePage.secBuyer')}>
              {/* Both are on papers the buyer already holds, so an edit shows them
                  and leaves them alone. Getting either wrong is a cancellation,
                  not a correction. */}
              <label className={LABEL}>{t('uiLabel.Customer')}</label>
              {isEdit ? (
                <ReadOnlyBox>{selectedCustomer?.label || "—"}</ReadOnlyBox>
              ) : (
                <DdlMultiline
                  onSelect={setSelectedCustomer}
                  acType=""
                  placeholder={t('unitSalePage.selectCustomer')}
                />
              )}

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL}>{t('uiLabel.Unit')}</label>
                  {isEdit ? (
                    <ReadOnlyBox>{selectedUnit?.label || "—"}</ReadOnlyBox>
                  ) : (
                    <BuildingUnitDropdown
                      onSelect={onUnitSelect}
                      value={selectedUnit}
                      placeholder={t('unitSalePage.selectUnit')}
                    />
                  )}
                </div>
                <div>
                  <label className={LABEL}>
                    {t('uiLabel.Parking')}{" "}
                    <span className="font-normal text-gray-400">({t('unitSalePage.optional')})</span>
                  </label>
                  {/* Editable in both modes: a parking added, dropped or swapped
                      is the correction this screen is most often opened for. */}
                  <BuildingParkingDropdown
                    onSelect={onParkingSelect}
                    value={selectedParking}
                    placeholder={t('unitSalePage.selectParking')}
                  />
                </div>
              </div>

              {/* Who this property is left to. Only shown once a buyer is chosen:
                  the list is theirs, and an empty box before that explains
                  nothing. People are added on the customer screen -- this screen
                  only decides which of them stand against THIS property. */}
              {!isEdit && selectedCustomer && (
                <div className="mt-3 rounded-md border border-dashed border-[rgb(var(--c-border))] p-3">
                  <div className="flex items-center justify-between">
                    <label className={`${LABEL} mb-0`}>{t('unitSalePage.nominee')}</label>
                    {pickedNominees.length > 0 && (
                      <span
                        className={`text-xs ${shareTotal > 100 ? "text-red-500" : "text-gray-500 dark:text-gray-400"}`}
                      >
                        {t('unitSalePage.nomineeSelected', { n: pickedNominees.length })}
                        {shareTotal > 0 ? ` · ${shareTotal}%` : ""}
                      </span>
                    )}
                  </div>

                  {nomineesLoading ? (
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{t('unitSalePage.loadingShort')}</p>
                  ) : customerNominees.length === 0 ? (
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{t('unitSalePage.noNominee')}</p>
                  ) : (
                    <div className="mt-2 max-h-44 space-y-1 overflow-y-auto pr-1">
                      {customerNominees.map((nominee) => {
                        const pick = nomineePicks[nominee.id];

                        return (
                          <div key={nominee.id} className="flex items-center gap-2 text-sm">
                            <Input
                              type="checkbox"
                              id={`nominee-${nominee.id}`}
                              checked={Boolean(pick?.checked)}
                              onChange={() => toggleNominee(nominee.id, nominee)}
                              className={FIELD_CHECKBOX}
                            />
                            <label
                              htmlFor={`nominee-${nominee.id}`}
                              className="flex-1 cursor-pointer truncate"
                              title={[nominee.name, nominee.relation, formatMobile(nominee.mobile, mobileFormat)]
                                .filter(Boolean)
                                .join(" · ")}
                            >
                              {nominee.name}
                              {nominee.relation ? (
                                <span className="text-xs text-gray-500 dark:text-gray-400">
                                  {" "}
                                  ({titleCase(nominee.relation)})
                                </span>
                              ) : null}
                            </label>

                            {/* Only for the ticked ones: a share against somebody
                                who is not a nominee of this flat means nothing. */}
                            {pick?.checked && (
                              <div className="flex items-center gap-1">
                                <InputElement
                                  id={`nominee-share-${nominee.id}`}
                                  name={`nominee-share-${nominee.id}`}
                                  type="number"
                                  label=""
                                  placeholder="%"
                                  className="w-16 text-right text-xs"
                                  value={pick.share}
                                  onChange={(e: any) => setNomineeShare(nominee.id, e.target.value)}
                                />
                                <span className="text-xs text-gray-500 dark:text-gray-400">%</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {pickedNominees.length > 1 && shareTotal === 0 && (
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{t('unitSalePage.jointShares')}</p>
                  )}
                </div>
              )}
            </Section>

            <Section n={2} title={t('unitSalePage.secCharges')} hint={t('unitSalePage.secChargesHint')}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_8rem]">
                <div>
                  <label className={LABEL}>{t('unitSalePage.chargeType')}</label>
                  <BuildingUnitChargesDropdown
                    onSelect={setChargeType}
                    placeholder={t('unitSalePage.selectCharge')}
                  />
                </div>
                <div>
                  <label className={LABEL}>{t('unitSalePage.amountTk')}</label>
                  <InputElement
                    id="amount"
                    name="amount"
                    type="number"
                    label=""
                    placeholder="0"
                    className="text-right text-sm"
                    value={chargeAmount}
                    onChange={(e: any) => setChargeAmount(e.target.value)}
                  />
                </div>
              </div>
              <Button
                onClick={addCustomCharge}
                variant="default"
                className="mt-3 inline-flex w-full items-center justify-center gap-2 px-3 text-sm font-medium"
              >
                <FiPlus />
                {t('unitSalePage.addCharge')}
              </Button>
            </Section>

            {/* Correcting a sale asks for none of the payment boxes: the booking
                money is a receipt with its own number, already in the buyer's
                hands and on the cash book. What an edit needs instead is the date
                the sale is dated, a note, and the plain facts that decide whether
                the figure below may move at all. */}
            {isEdit ? (
              <Section n={3} title={t('unitSalePage.secEdit')}>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className={LABEL}>{t('uiLabel.Sale Date')}</label>
                    <InputDatePicker
                      id="sale_date"
                      name="sale_date"
                      selectedDate={saleDate}
                      setSelectedDate={setSaleDate}
                      setCurrentDate={setSaleDate}
                      className="text-sm"
                    />
                  </div>
                  <div>
                    <label className={LABEL}>{t('uiLabel.Note')}</label>
                    <InputElement
                      id="note"
                      name="note"
                      type="text"
                      label=""
                      placeholder={t('unitSalePage.notePlaceholder')}
                      className="text-sm"
                      value={note}
                      onChange={(e: any) => setNote(e.target.value)}
                    />
                  </div>
                </div>

                <div className="mt-3 space-y-1 border-t border-[rgb(var(--c-border))] pt-2 text-xs">
                  <p className="text-gray-600 dark:text-gray-300">
                    {t('unitSalePage.receivedSoFar', { amount: formatAmount(guards?.received ?? 0) })}
                  </p>

                  {guards?.is_approved ? (
                    <p className="text-red-500">{t('unitSalePage.approvedWarn')}</p>
                  ) : null}

                  {(guards?.letter_count ?? 0) > 0 || (guards?.booking_form_count ?? 0) > 0 ? (
                    <p className="text-amber-600 dark:text-amber-500">
                      {t('unitSalePage.papersIssued', {
                        letters: guards?.letter_count ?? 0,
                        forms: guards?.booking_form_count ?? 0,
                      })}
                    </p>
                  ) : null}

                  {(guards?.installment_count ?? 0) > 0 ? (
                    <p className="text-amber-600 dark:text-amber-500">
                      {t('unitSalePage.installmentsWarn', { n: guards?.installment_count })}
                    </p>
                  ) : null}
                </div>
              </Section>
            ) : (
              <Section n={3} title={t('unitSalePage.secPayment')}>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className={LABEL}>{t('unitSalePage.paymentMode')}</label>
                    <DropdownCommon
                      id="payment_mode"
                      name="payment_mode"
                      label=""
                      value={paymentMode}
                      onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onPaymentModeChange(e.target.value)}
                      className="w-full text-sm"
                      data={UNIT_SALE_PAYMENT_MODES}
                    />
                  </div>
                  <div>
                    <label className={LABEL}>{t('unitSalePage.receiptNo')}</label>
                    <InputElement
                      id="receipt_no"
                      name="receipt_no"
                      type="text"
                      label=""
                      placeholder={t('unitSalePage.receiptPlaceholder')}
                      className="text-sm"
                      value={moneyReceipt}
                      onChange={(e: any) => setMoneyReceipt(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={LABEL}>{t('unitSalePage.bookingTk')}</label>
                    <InputElement
                      id="bookingMoney"
                      name="bookingMoney"
                      type="number"
                      placeholder="0"
                      label=""
                      className="text-right text-sm"
                      value={bookingMoney}
                      onChange={(e: any) => setBookingMoney(e.target.value)}
                    />
                  </div>
                  {showBankFields && (
                    <>
                      <div>
                        <label className={LABEL}>{t('unitSalePage.checkNo')}</label>
                        <InputElement
                          id="checkNumber"
                          name="checkNumber"
                          type="text"
                          placeholder={t('unitSalePage.checkPlaceholder')}
                          label=""
                          className="text-sm"
                          value={checkNumber}
                          onChange={(e: any) => setCheckNumber(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className={LABEL}>{t('unitSalePage.bankName')}</label>
                        <InputElement
                          id="bankName"
                          name="bankName"
                          type="text"
                          placeholder={t('unitSalePage.bankPlaceholder')}
                          label=""
                          className="text-sm"
                          value={bankName}
                          onChange={(e: any) => setBankName(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className={LABEL}>{t('unitSalePage.branchName')}</label>
                        <InputElement
                          id="branchName"
                          name="branchName"
                          type="text"
                          placeholder={t('unitSalePage.branchPlaceholder')}
                          label=""
                          className="text-sm"
                          value={branchName}
                          onChange={(e: any) => setBranchName(e.target.value)}
                        />
                      </div>
                    </>
                  )}
                </div>
              </Section>
            )}

            <div className="border-t border-[rgb(var(--c-border))] bg-gray-50 p-4 dark:bg-white/5">
              <div className="flex gap-2">
                <ButtonLoading
                  onClick={isEdit ? submitEdit : submitToApi}
                  label={isEdit ? t('uiLabel.Update') : t('uiLabel.Save')}
                  icon={
                    loading ? (
                      <LogoLoader size={18} className="text-white mr-2" />
                    ) : (
                      <FiSave className="text-white text-lg mr-2" />
                    )
                  }
                  className="flex-1 p-2"
                  disabled={!items.length || loading || saleLoading}
                />
                <ButtonLoading
                  onClick={() =>
                    navigate(
                      // Back where it was opened from: the report a wrong figure is
                      // noticed on, or the unit list a sale is started from.
                      isEdit ? routes.real_estate_sold_units : "../real-estate/unit/list",
                    )
                  }
                  label={t('uiLabel.Back')}
                  icon={<FiArrowLeft className="mr-3" />}
                  className="flex-1 p-2"
                />
              </div>
              {/* A greyed Save says nothing on its own -- say what opens it. */}
              {!items.length && !saleLoading && (
                <p className="mt-2 text-center text-xs text-gray-500 dark:text-gray-400">
                  {t('unitSalePage.saveHint')}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: the money first, then the lines that make it up. */}
        <div className="space-y-3 lg:col-span-7 xl:col-span-8">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <SummaryTile label={t('uiLabel.Grand Total')} value={formatAmount(total)} tone="border-l-sky-500" />
            <SummaryTile
              label={isEdit ? t('uiLabel.Received') : t('uiLabel.Booking')}
              value={formatAmount(paid)}
              tone="border-l-emerald-500"
            />
            <SummaryTile
              label={t('uiLabel.Due')}
              value={formatAmount(dueShown)}
              tone="border-l-rose-500"
              strong={dueShown > 0}
            />
          </div>

          <div className="overflow-hidden rounded-lg border border-[rgb(var(--c-border))]">
            <table className={`w-full text-sm ${TABLE_BODY}`}>
              <thead className={TABLE_HEAD}>
                <tr>
                  <th className="p-2 text-left">{t('uiLabel.Item')}</th>
                  <th className="p-2 text-left">{t('uiLabel.Linked')}</th>
                  <th className="p-2 text-right">{t('uiLabel.Amount')}</th>
                  <th className="w-24 p-2 text-center">{t('uiLabel.Action')}</th>
                </tr>
              </thead>

              <tbody>
                {items.map((it) => (
                  <tr key={it.id}>
                    <td className="p-2 font-medium">{itemTitle(it)}</td>
                    <td className="p-2 text-gray-600 dark:text-gray-300">{linkedText(it.linkedTo)}</td>

                    <td className="p-2 text-right">
                      {editingId === it.id ? (
                        <div className="flex items-center justify-end gap-1">
                          <InputElement
                            className="w-24 text-right"
                            type="number"
                            value={draftValue}
                            onChange={(e: any) => setDraftValue(e.target.value)}
                          />
                          <FiCheck className="cursor-pointer" onClick={() => saveEdit(it)} />
                          <FiX className="cursor-pointer" onClick={() => setEditingId(null)} />
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-2 tabular-nums">
                          <span
                            className={`text-xs ${it.effect === "-" ? "text-rose-500" : "text-gray-500 dark:text-gray-300"}`}
                          >
                            {it.effect === "-" ? "(-)" : "(+)"}
                          </span>
                          <span className="font-medium">{formatAmount(it.amount)}</span>
                        </div>
                      )}
                    </td>

                    <td className="p-2">
                      {it.editMode === "LOCKED" ? (
                        <div className="flex items-center justify-center gap-3">
                          <FiLock className="text-gray-400" />

                          {it.type === "PARKING" && (
                            <FiTrash2
                              className="cursor-pointer text-red-500"
                              title={t('unitSalePage.removeParking')}
                              onClick={() => {
                                if (confirm(t('unitSalePage.removeParkingConfirm'))) {
                                  removeParking();
                                }
                              }}
                            />
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center justify-center gap-3">
                          <FiEdit2 className="cursor-pointer text-blue-500" onClick={() => startEdit(it)} />
                          <FiTrash2
                            className="cursor-pointer text-red-500"
                            onClick={() => setItems((p) => p.filter((x) => x.id !== it.id))}
                          />
                        </div>
                      )}
                    </td>
                  </tr>
                ))}

                {!items.length && (
                  <tr>
                    <td className="px-4 py-8 text-center text-gray-500 dark:text-gray-400" colSpan={4}>
                      {saleLoading ? t('unitSalePage.loading') : t('unitSalePage.empty')}
                    </td>
                  </tr>
                )}
              </tbody>

              {/* The totals sit under the lines they add up, not in the page corner. */}
              {items.length > 0 && (
                <tfoot className={TABLE_FOOT}>
                  <tr>
                    <td className="p-2 font-semibold" colSpan={2}>
                      {t('uiLabel.Grand Total')}
                    </td>
                    <td className="p-2 text-right font-semibold tabular-nums">{formatAmount(total)}</td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ================= LAYOUT PIECES ================= */

const LABEL = "mb-1 block text-xs font-semibold text-gray-700 dark:text-gray-300";

/** One numbered step of the form, in the order a sale is made. */
const Section = ({
  n,
  title,
  hint,
  children,
}: {
  n: number;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) => (
  <section className="border-b border-[rgb(var(--c-border))] p-4">
    <div className="mb-3 flex items-center gap-2">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-100 text-xs font-bold text-sky-700 dark:bg-sky-900/40 dark:text-sky-300">
        {n}
      </span>
      <div className="leading-tight">
        <h2 className="text-sm font-semibold text-gray-900 dark:text-[rgb(var(--c-text))]">{title}</h2>
        {hint ? <p className="text-xs text-gray-500 dark:text-gray-400">{hint}</p> : null}
      </div>
    </div>
    {children}
  </section>
);

/** A value an edit shows but may not change. */
const ReadOnlyBox = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded border border-[rgb(var(--c-border))] bg-gray-100 px-3 py-2 text-sm text-gray-700 dark:bg-gray-700/40 dark:text-gray-200">
    {children}
  </div>
);

const SummaryTile = ({
  label,
  value,
  tone,
  strong,
}: {
  label: string;
  value: string;
  tone: string;
  strong?: boolean;
}) => (
  <div className={`rounded-lg border border-[rgb(var(--c-border))] border-l-4 ${tone} ${SURFACE} px-4 py-3`}>
    <div className="text-xs text-gray-500 dark:text-gray-400">{label}</div>
    <div className={`mt-1 text-xl font-semibold tabular-nums ${strong ? "text-rose-600 dark:text-rose-400" : ""}`}>
      {value}
    </div>
  </div>
);
