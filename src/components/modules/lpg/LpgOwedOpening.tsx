import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { trxDateToDate } from '../../utils/utils-functions/transactionDate';
import { toast } from 'react-toastify';
import { FiSave } from 'react-icons/fi';

import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Loader from '../../../common/Loader';
import Table from '../../utils/others/Table';
import InputElement from '../../utils/fields/InputElement';
import InputDatePicker from '../../utils/fields/DatePicker';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import DdlMultiline from '../../utils/utils-functions/DdlMultiline';
import { FIELD_LABEL } from '../../../theme/fieldStyles';
import httpService from '../../services/httpService';
import { API_LPG_OWED_OPENING_URL } from '../../services/apiRoutes';
import {
  SECTION,
  asText,
  cylinderName,
  qty,
  reportError,
  rowsOf,
  showDate,
  unwrap,
  useLpgCylinderList,
} from './lpgShared';
import { CylinderSelect, cylSearchText, withBangla } from './lpgTrxShared';

const EMPTY = { cylinder: '', qty: '', direction: 'party_owes' };

/**
 * Cylinders already owed on the day the module starts. A customer who holds our
 * cylinders without having bought them owes us; the company that holds our
 * empties for refill owes us fulls. "We owe" covers the other way round.
 */
export default function LpgOwedOpening() {
  const { t } = useTranslation();
  const { list: cylinders } = useLpgCylinderList();
  const [party, setParty] = useState<any>(null);
  const trxDt = useSelector((st: any) => st.settings?.data?.trx_dt);
  const [date, setDate] = useState<Date | null>(null);
  // The branch's transaction date, once the settings have it; never the PC clock.
  useEffect(() => {
    if (!date && trxDt) setDate(trxDateToDate(trxDt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trxDt]);
  const [form, setForm] = useState(EMPTY);
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    setLoading(true);
    httpService
      .get(API_LPG_OWED_OPENING_URL)
      .then((response: any) => live && setRows(rowsOf(unwrap(response))))
      .catch((error: any) => live && reportError(error, t('lpg:loadFailed')))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [reload, t]);

  const save = async () => {
    if (!party?.value) return toast.error(t('lpg:owed.needParty'));
    if (!form.cylinder) return toast.error(t('lpg:owed.needCylinder'));
    if (!(Number(form.qty) > 0)) return toast.error(t('lpg:owed.needQty'));

    setSaving(true);
    try {
      const response: any = await httpService.post(API_LPG_OWED_OPENING_URL, {
        party_id: party.value,
        lpg_cylinder_id: Number(form.cylinder),
        qty: Number(form.qty),
        direction: form.direction,
        vr_date: asText(date),
      });
      if (response?.data?.success === false) {
        toast.error(response?.data?.message || t('lpg:saveFailed'));
        return;
      }
      toast.success(t('lpg:saved'));
      setForm(EMPTY);
      setReload((n) => n + 1);
    } catch (error: any) {
      reportError(error, t('lpg:saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'sl',
      header: t('lpg:col.sl'),
      width: 56,
      render: (_r: any, i: number) => i + 1,
    },
    {
      key: 'vr_date',
      header: t('lpg:col.date'),
      render: (r: any) => showDate(r.vr_date),
    },
    {
      key: 'vr_no',
      header: t('lpg:col.voucherNo'),
      render: (r: any) => r.vr_no ?? '',
    },
    {
      key: 'party_name',
      header: t('lpg:col.party'),
      render: (r: any) => r.party_name ?? '',
    },
    {
      key: 'cylinder',
      header: t('lpg:col.cylinder'),
      render: (r: any) => cylinderName(r),
    },
    {
      key: 'direction',
      header: t('lpg:owed.direction'),
      render: (r: any) =>
        r.direction === 'we_owe'
          ? t('lpg:owed.weOwe')
          : t('lpg:owed.partyOwes'),
    },
    {
      key: 'qty',
      header: t('lpg:col.qty'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (r: any) => qty(r.qty),
    },
  ];

  return (
    <div>
      <HelmetTitle title={t('lpg:owed.title')} />

      <div className={`${SECTION} mb-4`}>
        <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">
          {t('lpg:owed.hint')}
        </p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          <div>
            <InputDatePicker
              label={t('lpg:col.date')}
              className="w-full text-sm font-medium"
              selectedDate={date}
              setSelectedDate={setDate}
              setCurrentDate={setDate}
            />
          </div>
          <div>
            <label className={`${FIELD_LABEL} text-left text-sm`}>
              {t('lpg:col.party')}
            </label>
            <DdlMultiline
              acType={'3'}
              value={party}
              onSelect={(o: any) =>
                setParty(o ? { value: o.value, label: o.label } : null)
              }
              className="w-full"
            />
          </div>
          <CylinderSelect
            id="lpgOwedCylinder"
            name="cylinder"
            label={t('lpg:col.cylinder')}
            value={form.cylinder}
            onChange={(e) =>
              setForm((f) => ({ ...f, cylinder: e.target.value }))
            }
            data={[
              { id: '', name: t('lpg:selectCylinder') },
              ...(Array.isArray(cylinders) ? cylinders : []).map((c) => ({
                id: String(c.id),
                name: withBangla(cylinderName(c), c),
                search: cylSearchText(c),
              })),
            ]}
          />
          <DropdownCommon
            id="lpgOwedDirection"
            name="direction"
            label={t('lpg:owed.direction')}
            value={form.direction}
            onChange={(e) =>
              setForm((f) => ({ ...f, direction: e.target.value }))
            }
            data={[
              { id: 'party_owes', name: t('lpg:owed.partyOwes') },
              { id: 'we_owe', name: t('lpg:owed.weOwe') },
            ]}
          />
          <InputElement
            id="lpgOwedQty"
            name="qty"
            type="number"
            min={0}
            step="1"
            label={t('lpg:col.qty')}
            placeholder="0"
            value={form.qty}
            onChange={(e) => setForm((f) => ({ ...f, qty: e.target.value }))}
          />
        </div>
        <div className="mt-3 flex justify-end">
          <ButtonLoading
            onClick={save}
            buttonLoading={saving}
            disabled={saving}
            label={t('lpg:save')}
            icon={<FiSave />}
            className="px-6"
          />
        </div>
      </div>

      {loading ? <Loader /> : null}
      <Table
        stickyHeader
        columns={columns}
        data={rows}
        getRowKey={(r: any, i: number) => r.id ?? i}
        noDataMessage={t('lpg:noData')}
      />
    </div>
  );
}
