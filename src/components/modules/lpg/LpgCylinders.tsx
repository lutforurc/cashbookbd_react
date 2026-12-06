import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiEdit2, FiPlus, FiSave, FiX } from 'react-icons/fi';

import {
  Button,
  ButtonLoading,
  IconButton,
} from '../../../pages/UiElements/CustomButtons';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Loader from '../../../common/Loader';
import Table from '../../utils/others/Table';
import InputElement from '../../utils/fields/InputElement';
import FormToggleField from '../../utils/utils-functions/FormToggleField';
import httpService from '../../services/httpService';
import {
  API_LPG_BRANDS_URL,
  API_LPG_CYLINDERS_URL,
  API_LPG_CYLINDER_STATUS_URL,
  API_LPG_SIZES_URL,
} from '../../services/apiRoutes';
import {
  SECTION,
  money,
  reportError,
  rowsOf,
  unwrap,
  useLpgCylinderList,
} from './lpgShared';

const PRICES = [
  'gas_purchase_price',
  'gas_sale_price',
  'cylinder_cost',
  'cylinder_sale_price',
] as const;

const EMPTY_FORM = {
  id: 0,
  brand: '',
  size: '',
  gas_purchase_price: '',
  gas_sale_price: '',
  cylinder_cost: '',
  cylinder_sale_price: '',
  sells_gas: true,
  low_stock_at: '',
};

const nameOf = (row: any) => row?.name ?? row?.title ?? '';

/**
 * Brand x size: each is a pair of products (Full and Empty) the server makes on
 * save. Brand and size are picked from the list or typed new; a typed name the
 * list does not hold is created. Prices change monthly, so they are edited here.
 */
export default function LpgCylinders() {
  const { t } = useTranslation();
  const [reload, setReload] = useState(0);
  const { list, loading } = useLpgCylinderList(reload);
  const [brands, setBrands] = useState<any[]>([]);
  const [sizes, setSizes] = useState<any[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    httpService
      .get(API_LPG_BRANDS_URL)
      .then((r: any) => setBrands(rowsOf(unwrap(r))))
      .catch(() => setBrands([]));
    httpService
      .get(API_LPG_SIZES_URL)
      .then((r: any) => setSizes(rowsOf(unwrap(r))))
      .catch(() => setSizes([]));
  }, [reload]);

  const set = (key: string, value: any) =>
    setForm((f) => ({ ...f, [key]: value }));

  const startNew = () => {
    setForm(EMPTY_FORM);
    setOpen(true);
  };

  const startEdit = (row: any) => {
    setForm({
      id: row.id,
      brand: row.brand_name ?? '',
      size: row.size_name ?? '',
      gas_purchase_price: String(row.gas_purchase_price ?? ''),
      gas_sale_price: String(row.gas_sale_price ?? ''),
      cylinder_cost: String(row.cylinder_cost ?? ''),
      cylinder_sale_price: String(row.cylinder_sale_price ?? ''),
      sells_gas: Number(row.sells_gas) === 1,
      low_stock_at: Number(row.low_stock_at) > 0 ? String(row.low_stock_at) : '',
    });
    setOpen(true);
  };

  const save = async () => {
    const brand = form.brand.trim();
    const size = form.size.trim();
    if (!brand) return toast.error(t('lpg:cyl.needBrand'));
    if (!size) return toast.error(t('lpg:cyl.needSize'));

    // A name the list holds goes as its id; anything else is a new one.
    const brandRow = brands.find(
      (b) => nameOf(b).toLowerCase() === brand.toLowerCase(),
    );
    const sizeRow = sizes.find(
      (s) => nameOf(s).toLowerCase() === size.toLowerCase(),
    );
    const payload: Record<string, any> = {
      manufacture_id: brandRow?.id ?? undefined,
      brand_name: brandRow ? undefined : brand,
      pack_size_id: sizeRow?.id ?? undefined,
      size_name: sizeRow ? undefined : size,
      sells_gas: form.sells_gas ? 1 : 0,
      // Saved into the Full item's reorder level; blank = the default of 5.
      low_stock_at: Math.max(0, Math.floor(Number(form.low_stock_at) || 0)),
    };
    PRICES.forEach((k) => (payload[k] = Number(form[k]) || 0));

    setSaving(true);
    try {
      const response: any = await httpService.post(
        form.id ? `${API_LPG_CYLINDERS_URL}/${form.id}` : API_LPG_CYLINDERS_URL,
        payload,
      );
      if (response?.data?.success === false) {
        toast.error(response?.data?.message || t('lpg:saveFailed'));
        return;
      }
      toast.success(t('lpg:saved'));
      setOpen(false);
      setReload((n) => n + 1);
    } catch (error: any) {
      reportError(error, t('lpg:saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (row: any) => {
    try {
      await httpService.post(API_LPG_CYLINDER_STATUS_URL(row.id), {
        status: Number(row.status) === 1 ? 0 : 1,
      });
      setReload((n) => n + 1);
    } catch (error: any) {
      reportError(error, t('lpg:saveFailed'));
    }
  };

  const rows = Array.isArray(list) ? list : [];

  const columns = [
    {
      key: 'sl',
      header: t('lpg:col.sl'),
      width: 56,
      render: (_r: any, i: number) => i + 1,
    },
    {
      key: 'brand',
      header: t('lpg:col.brand'),
      render: (r: any) => r.brand_name,
    },
    { key: 'size', header: t('lpg:col.size'), render: (r: any) => r.size_name },
    ...PRICES.map((k) => ({
      key: k,
      header: t(`lpg:col.${k}`),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (r: any) => money(r[k]),
    })),
    {
      key: 'sells_gas',
      header: t('lpg:col.sellsGas'),
      render: (r: any) =>
        Number(r.sells_gas) === 1 ? t('lpg:yes') : t('lpg:cyl.emptiesOnly'),
    },
    {
      key: 'status',
      header: t('lpg:col.status'),
      render: (r: any) => (
        <Button
          type="button"
          title={t('lpg:cyl.toggleStatus')}
          onClick={() => toggleStatus(r)}
          className={
            Number(r.status ?? 1) === 1 ? 'text-meta-3' : 'text-danger'
          }
        >
          {Number(r.status ?? 1) === 1 ? t('lpg:active') : t('lpg:inactive')}
        </Button>
      ),
    },
    {
      key: 'action',
      header: t('lpg:col.action'),
      width: 70,
      render: (r: any) => (
        <IconButton
          icon={<FiEdit2 />}
          title={t('lpg:edit')}
          tone="primary"
          onClick={() => startEdit(r)}
        />
      ),
    },
  ];

  return (
    <div>
      <HelmetTitle title={t('lpg:cyl.title')} />

      <div className="mb-3 flex justify-end">
        <ButtonLoading
          onClick={startNew}
          buttonLoading={false}
          label={t('lpg:cyl.add')}
          icon={<FiPlus />}
          className="px-5"
        />
      </div>

      {open ? (
        <div className={`${SECTION} mb-4`}>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-base font-semibold">
              {form.id ? t('lpg:cyl.editTitle') : t('lpg:cyl.addTitle')}
            </h2>
            <IconButton
              icon={<FiX />}
              title={t('lpg:close')}
              onClick={() => setOpen(false)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <InputElement
              id="lpgBrand"
              name="brand"
              label={t('lpg:col.brand')}
              placeholder={t('lpg:cyl.brandHint')}
              value={form.brand}
              list="lpgBrandList"
              disabled={Boolean(form.id)}
              onChange={(e) => set('brand', e.target.value)}
            />
            <InputElement
              id="lpgSize"
              name="size"
              label={t('lpg:col.size')}
              placeholder={t('lpg:cyl.sizeHint')}
              value={form.size}
              list="lpgSizeList"
              disabled={Boolean(form.id)}
              onChange={(e) => set('size', e.target.value)}
            />
            {PRICES.map((k) => (
              <InputElement
                key={k}
                id={`lpg_${k}`}
                name={k}
                type="number"
                min={0}
                label={t(`lpg:col.${k}`)}
                placeholder="0"
                value={form[k]}
                onChange={(e) => set(k, e.target.value)}
              />
            ))}
          </div>
          <datalist id="lpgBrandList">
            {brands.map((b) => (
              <option key={b.id} value={nameOf(b)} />
            ))}
          </datalist>
          <datalist id="lpgSizeList">
            {sizes.map((s) => (
              <option key={s.id} value={nameOf(s)} />
            ))}
          </datalist>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
            <FormToggleField
              label={t('lpg:cyl.sellsGas')}
              description={t('lpg:cyl.sellsGasHint')}
              checked={form.sells_gas}
              onChange={(v) => set('sells_gas', v)}
            />
            <InputElement
              id="lpgLowStockAt"
              name="low_stock_at"
              type="number"
              min={0}
              label={t('lpg:cyl.lowStockAt')}
              placeholder={t('lpg:cyl.lowStockAtHint')}
              value={form.low_stock_at}
              onChange={(e) => set('low_stock_at', e.target.value)}
            />
          </div>
          <div className="flex justify-end">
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
      ) : null}

      {loading ? <Loader /> : null}
      <Table
        columns={columns}
        data={rows}
        getRowKey={(r: any) => r.id}
        noDataMessage={t('lpg:cyl.none')}
      />
    </div>
  );
}
