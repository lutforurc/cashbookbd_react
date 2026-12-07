import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiSave } from 'react-icons/fi';

import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Loader from '../../../common/Loader';
import Table from '../../utils/others/Table';
import InputElement from '../../utils/fields/InputElement';
import httpService from '../../services/httpService';
import { API_LPG_OPENING_STOCK_URL } from '../../services/apiRoutes';
import { cylinderName, money, reportError, rowsOf, unwrap } from './lpgShared';

const KINDS = ['full', 'empty', 'damaged'] as const;
type Kind = (typeof KINDS)[number];

/**
 * The cylinders on hand on the day the module starts: fulls, empties and
 * damaged, per brand x size. Saved as product opening at the setup's values
 * (a Full at gas cost + shell cost, an Empty at shell cost).
 */
export default function LpgOpeningStock() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<any[]>([]);
  const [values, setValues] = useState<Record<string, Record<Kind, string>>>(
    {},
  );
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    setLoading(true);
    httpService
      .get(API_LPG_OPENING_STOCK_URL)
      .then((response: any) => {
        if (!live) return;
        const list = rowsOf(unwrap(response));
        setRows(list);
        const next: Record<string, Record<Kind, string>> = {};
        list.forEach((r: any) => {
          const id = String(r.lpg_cylinder_id ?? r.id);
          next[id] = {
            full: Number(r.full_opening) ? String(r.full_opening) : '',
            empty: Number(r.empty_opening) ? String(r.empty_opening) : '',
            damaged: Number(r.damaged_opening) ? String(r.damaged_opening) : '',
          };
        });
        setValues(next);
      })
      .catch((error: any) => live && reportError(error, t('lpg:loadFailed')))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [reload, t]);

  const idOf = (r: any) => String(r.lpg_cylinder_id ?? r.id);
  const valueOf = (r: any, k: Kind) => values[idOf(r)]?.[k] ?? '';
  const setValue = (r: any, k: Kind, v: string) =>
    setValues((all) => ({
      ...all,
      [idOf(r)]: {
        ...{ full: '', empty: '', damaged: '' },
        ...all[idOf(r)],
        [k]: v,
      },
    }));

  const save = async () => {
    setSaving(true);
    try {
      const payload = rows.map((r) => ({
        lpg_cylinder_id: Number(idOf(r)),
        full_qty: Number(valueOf(r, 'full')) || 0,
        empty_qty: Number(valueOf(r, 'empty')) || 0,
        damaged_qty: Number(valueOf(r, 'damaged')) || 0,
      }));
      const response: any = await httpService.post(API_LPG_OPENING_STOCK_URL, {
        rows: payload,
      });
      if (response?.data?.success === false) {
        toast.error(response?.data?.message || t('lpg:saveFailed'));
        return;
      }
      toast.success(t('lpg:saved'));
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
      key: 'cylinder',
      header: t('lpg:col.cylinder'),
      render: (r: any) => cylinderName(r),
    },
    {
      key: 'value',
      header: t('lpg:col.valueEach'),
      render: (r: any) =>
        t('lpg:opening.valueEach', {
          full: money(r.full_rate),
          empty: money(r.empty_rate),
        }),
    },
    ...KINDS.map((k) => ({
      key: k,
      header: t(`lpg:col.${k}`),
      width: 130,
      headerClass: 'text-right',
      render: (r: any) => (
        <InputElement
          id={`lpgOpen${k}${idOf(r)}`}
          name={k}
          type="number"
          min={0}
          step="1"
          placeholder="0"
          className="text-right"
          value={valueOf(r, k)}
          onChange={(e) => setValue(r, k, e.target.value)}
        />
      ),
    })),
  ];

  return (
    <div>
      <HelmetTitle title={t('lpg:opening.title')} />
      <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">
        {t('lpg:opening.hint')}
      </p>
      {loading ? <Loader /> : null}
      <Table
        stickyHeader
        stickyReserve={84}
        columns={columns}
        data={rows}
        getRowKey={(r: any) => idOf(r)}
        noDataMessage={t('lpg:cyl.none')}
      />
      <div className="mt-3 flex justify-end">
        <ButtonLoading
          onClick={save}
          buttonLoading={saving}
          disabled={saving || !rows.length}
          label={t('lpg:save')}
          icon={<FiSave />}
          className="px-6"
        />
      </div>
    </div>
  );
}
