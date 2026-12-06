import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiSave } from 'react-icons/fi';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Loader from '../../../common/Loader';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import DdlMultiline from '../../utils/utils-functions/DdlMultiline';
import { handleInputKeyDown } from '../../utils/utils-functions/handleKeyDown';
import { FIELD_LABEL } from '../../../theme/fieldStyles';
import httpService from '../../services/httpService';
import { LpgBackButton } from './lpgShared';
import { LPG_TRX_API, LPG_TRX_ROUTES, SECTION, CylinderSelect, cylOptionsOf, failToast, lpgList, unwrap, useLpgCylinders } from './lpgTrxShared';

export type LpgAdjustKind = 'empty-received' | 'empty-returned' | 'damaged' | 'swap';

const str = (v: any) => (v === null || v === undefined ? '' : String(v));
const n = (v: any) => Number(v) || 0;

/** Empty Received, Empty Returned, Damaged and Brand Swap: one cylinder movement each. */
const LpgAdjustForm = ({ kind }: { kind: LpgAdjustKind }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const editing = Boolean(id);
  const { cylinders } = useLpgCylinders(t('lpgTrx:loadFailed'));
  const swap = kind === 'swap';
  const damaged = kind === 'damaged';
  const needsParty = kind === 'empty-received' || kind === 'empty-returned';

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [party, setParty] = useState<{ value: any; label: string } | null>(null);
  const [cyl, setCyl] = useState('');
  const [qty, setQty] = useState('');
  const [state, setState] = useState<'full' | 'empty'>('empty');
  const [getCyl, setGetCyl] = useState('');
  const [getQty, setGetQty] = useState('');
  const [amount, setAmount] = useState('');
  const [direction, setDirection] = useState<'receive' | 'pay'>('receive');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!editing) return;
    setLoading(true);
    httpService
      .get(LPG_TRX_API.voucher(id))
      .then((res) => {
        const v = unwrap(res);
        if (v?.party_coa4_id) setParty({ value: v.party_coa4_id, label: v.party_name || `#${v.party_coa4_id}` });
        setNote(str(v?.note));
        const lines = lpgList(v?.lines);
        // Swap: the empty going out is the give side, the one coming in the get side.
        const give = swap ? lines.find((l: any) => l.kind === 'empty_out') : lines[0];
        const get = lines.find((l: any) => l.kind === 'empty_in');
        setCyl(str(give?.lpg_cylinder_id));
        setQty(str(give?.qty));
        // A damaged line's note says which item it wrote off.
        if (damaged) setState(give?.note === 'full' ? 'full' : 'empty');
        if (swap) {
          setGetCyl(str(get?.lpg_cylinder_id));
          setGetQty(str(get?.qty));
          if (v?.money) {
            setAmount(str(v.money.amount));
            setDirection(v.money.direction === 'out' ? 'pay' : 'receive');
            // The money's account is the party, unless it went through cash.
            if (Number(v.money.account) !== 17) setParty({ value: v.money.account, label: v.money.account_name || `#${v.money.account}` });
          }
        }
      })
      .catch((error) => failToast(error, t('lpgTrx:loadFailed')))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const options = (pick: string, keep: string) => [
    { id: '', name: pick },
    ...cylOptionsOf(cylinders, t, keep),
  ];

  const save = async () => {
    if (needsParty && !party) return toast.error(t('lpgTrx:needParty'));
    if (!cyl || !(n(qty) > 0) || (swap && (!getCyl || !(n(getQty) > 0)))) return toast.error(t('lpgTrx:needLines'));
    if (swap && n(amount) > 0 && !party) return toast.error(t('lpgTrx:needPartyForAmount'));

    const lineKind = { 'empty-received': 'empty_in', 'empty-returned': 'empty_out', damaged: 'damaged', swap: 'empty_out' }[kind];
    const body: Record<string, any> = {
      party: party ? Number(party.value) : null,
      notes: note.trim() || null,
      lines: [
        { lpg_cylinder_id: Number(cyl), kind: lineKind, qty: n(qty), ...(damaged ? { item: state } : {}) },
        ...(swap ? [{ lpg_cylinder_id: Number(getCyl), kind: 'empty_in', qty: n(getQty) }] : []),
      ],
    };
    if (swap && n(amount) > 0) {
      body.money_amount = n(amount);
      body.money_direction = direction === 'pay' ? 'out' : 'in';
      // Settled through the chosen party, or cash when none is chosen.
      if (party) body.money_account = Number(party.value);
    }

    setSaving(true);
    try {
      const saved = unwrap(await httpService.post(LPG_TRX_API.save(kind, id), body));
      toast.success(t('lpgTrx:saved', { no: saved?.vr_no ?? '' }));
      const target = saved?.id ?? id;
      if (target) navigate(LPG_TRX_ROUTES.view(target));
    } catch (error) {
      failToast(error, t('lpgTrx:saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const titleKey = { 'empty-received': 'emptyReceived', 'empty-returned': 'emptyReturned', damaged: 'damaged', swap: 'swap' }[kind];

  return (
    <div className="pb-6">
      <HelmetTitle title={t(`lpgTrx:titles.${titleKey}`)} />
      <div className="mb-3"><LpgBackButton /></div>
      {loading ? <Loader /> : null}
      <p className="mb-3 text-sm text-[rgb(var(--c-text-muted))]">{t(`lpgTrx:hints.${titleKey}`)}</p>

      <div className={`${SECTION} grid max-w-4xl grid-cols-1 gap-3 md:grid-cols-2`}>

        {!damaged ? (
          <div>
            <label className={`${FIELD_LABEL} mb-1 block text-sm`}>
              {kind === 'empty-received' ? t('lpgTrx:customer') : swap ? t('lpgTrx:partyOptional') : t('lpgTrx:party')}
            </label>
            <DdlMultiline
              id="lpgParty"
              name="party"
              acType={'3'}
              placeholder={kind === 'empty-received' ? t('lpgTrx:pickCustomer') : t('lpgTrx:pickParty')}
              value={party}
              onSelect={(o: any) => setParty(o?.value ? { value: o.value, label: o.label } : null)}
              onKeyDown={(e) => handleInputKeyDown(e, 'lpgCyl')}
            />
          </div>
        ) : null}

        <CylinderSelect
          id="lpgCyl"
          name="cylinder"
          label={swap ? t('lpgTrx:giveCylinder') : t('lpgTrx:cylinder')}
          value={cyl}
          onChange={(e) => setCyl(e.target.value)}
          onKeyDown={(e) => handleInputKeyDown(e, damaged ? 'lpgState' : 'lpgQty')}
          data={options(t('lpgTrx:pickCylinder'), cyl)}
        />
        <div className={damaged ? 'grid grid-cols-2 gap-2' : ''}>
          {damaged ? (
            <DropdownCommon
              id="lpgState"
              name="state"
              label={t('lpgTrx:fullOrEmpty')}
              value={state}
              onChange={(e) => setState(e.target.value as 'full' | 'empty')}
              onKeyDown={(e) => handleInputKeyDown(e, 'lpgQty')}
              data={[
                { id: 'empty', name: t('lpgTrx:empty') },
                { id: 'full', name: t('lpgTrx:full') },
              ]}
            />
          ) : null}
          <InputElement placeholder=""
            id="lpgQty"
            name="qty"
            type="number"
            min={0}
            label={swap ? t('lpgTrx:giveQty') : t('lpgTrx:qty')}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            onKeyDown={(e) => handleInputKeyDown(e, swap ? 'lpgGetCyl' : 'lpgNote')}
          />
        </div>

        {swap ? (
          <>
            <CylinderSelect
              id="lpgGetCyl"
              name="get_cylinder"
              label={t('lpgTrx:getCylinder')}
              value={getCyl}
              onChange={(e) => setGetCyl(e.target.value)}
              onKeyDown={(e) => handleInputKeyDown(e, 'lpgGetQty')}
              data={options(t('lpgTrx:pickCylinder'), getCyl)}
            />
            <InputElement placeholder=""
              id="lpgGetQty"
              name="get_qty"
              type="number"
              min={0}
              label={t('lpgTrx:getQty')}
              value={getQty}
              onChange={(e) => setGetQty(e.target.value)}
              onKeyDown={(e) => handleInputKeyDown(e, 'lpgDirection')}
            />
            <DropdownCommon
              id="lpgDirection"
              name="direction"
              label={t('lpgTrx:moneyDirection')}
              value={direction}
              onChange={(e) => setDirection(e.target.value as 'receive' | 'pay')}
              onKeyDown={(e) => handleInputKeyDown(e, 'lpgAmount')}
              data={[
                { id: 'receive', name: t('lpgTrx:weReceive') },
                { id: 'pay', name: t('lpgTrx:wePay') },
              ]}
            />
            <InputElement placeholder=""
              id="lpgAmount"
              name="amount"
              type="number"
              min={0}
              label={t('lpgTrx:amountOptional')}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              onKeyDown={(e) => handleInputKeyDown(e, 'lpgNote')}
            />
          </>
        ) : null}

        <div className="md:col-span-2">
          <InputElement placeholder="" id="lpgNote" name="note" label={t('lpgTrx:note')} value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => handleInputKeyDown(e, 'lpgSave')} />
        </div>
        <div className="md:col-span-2">
          <ButtonLoading id="lpgSave" onClick={() => void save()} buttonLoading={saving} disabled={saving || loading} label={t('lpgTrx:save')} icon={<FiSave className="text-base" />} />
        </div>
      </div>
    </div>
  );
};

export default LpgAdjustForm;
