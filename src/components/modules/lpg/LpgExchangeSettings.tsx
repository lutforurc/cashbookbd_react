import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FiSave } from 'react-icons/fi';

import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Loader from '../../../common/Loader';
import Table from '../../utils/others/Table';
import InputElement from '../../utils/fields/InputElement';
import ToggleSwitch from '../../utils/utils-functions/ToggleSwitch';
import httpService from '../../services/httpService';
import { API_LPG_EXCHANGE_RULES_URL } from '../../services/apiRoutes';
import {
  cylinderName,
  reportError,
  rowsOf,
  unwrap,
  useLpgCylinderList,
} from './lpgShared';

type Rule = { accept: boolean; charge: string };

/**
 * Which other-brand empties a refill may take, and the extra charge for each.
 * The brand being sold is always taken back free for its own empty; every
 * other brand x size is refused until switched on here.
 */
export default function LpgExchangeSettings() {
  const { t } = useTranslation();
  const { list, loading } = useLpgCylinderList();
  const [rules, setRules] = useState<Record<string, Rule>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    httpService
      .get(API_LPG_EXCHANGE_RULES_URL)
      .then((response: any) => {
        const next: Record<string, Rule> = {};
        rowsOf(unwrap(response)).forEach((r: any) => {
          next[String(r.lpg_cylinder_id)] = {
            accept: Number(r.accept) === 1,
            charge: String(r.charge ?? ''),
          };
        });
        setRules(next);
      })
      .catch((error: any) => reportError(error, t('lpg:loadFailed')));
  }, [t]);

  const ruleOf = (id: any): Rule =>
    rules[String(id)] ?? { accept: false, charge: '' };
  const setRule = (id: any, patch: Partial<Rule>) =>
    setRules((all) => ({ ...all, [String(id)]: { ...ruleOf(id), ...patch } }));

  const save = async () => {
    setSaving(true);
    try {
      const payload = {
        rules: (Array.isArray(list) ? list : []).map((c: any) => ({
          lpg_cylinder_id: c.id,
          accept: ruleOf(c.id).accept ? 1 : 0,
          charge: Number(ruleOf(c.id).charge) || 0,
        })),
      };
      const response: any = await httpService.post(
        API_LPG_EXCHANGE_RULES_URL,
        payload,
      );
      if (response?.data?.success === false)
        toast.error(response?.data?.message || t('lpg:saveFailed'));
      else toast.success(t('lpg:saved'));
    } catch (error: any) {
      reportError(error, t('lpg:saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  // Sorted by size so the brands that can stand in for each other sit together.
  const rows = (Array.isArray(list) ? list : [])
    .filter((c: any) => Number(c.status ?? 1) === 1)
    .sort(
      (a: any, b: any) =>
        String(a.size_name).localeCompare(String(b.size_name)) ||
        String(a.brand_name).localeCompare(String(b.brand_name)),
    );

  const columns = [
    {
      key: 'sl',
      header: t('lpg:col.sl'),
      width: 56,
      render: (_r: any, i: number) => i + 1,
    },
    {
      key: 'cylinder',
      header: t('lpg:col.otherBrandEmpty'),
      render: (r: any) => cylinderName(r),
    },
    {
      key: 'sells_gas',
      header: t('lpg:col.sellsGas'),
      render: (r: any) =>
        Number(r.sells_gas) === 1 ? t('lpg:yes') : t('lpg:cyl.emptiesOnly'),
    },
    {
      key: 'accept',
      header: t('lpg:col.accept'),
      render: (r: any) => (
        <ToggleSwitch
          ariaLabel={t('lpg:col.accept')}
          checked={ruleOf(r.id).accept}
          onChange={(v: boolean) => setRule(r.id, { accept: v })}
        />
      ),
    },
    {
      key: 'charge',
      header: t('lpg:col.charge'),
      width: 160,
      headerClass: 'text-right',
      render: (r: any) => (
        <InputElement
          id={`lpgCharge${r.id}`}
          name="charge"
          type="number"
          min={0}
          placeholder="0"
          className="text-right"
          value={ruleOf(r.id).charge}
          disabled={!ruleOf(r.id).accept}
          onChange={(e) => setRule(r.id, { charge: e.target.value })}
        />
      ),
    },
  ];

  return (
    <div>
      <HelmetTitle title={t('lpg:exchange.title')} />
      <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">
        {t('lpg:exchange.hint')}
      </p>
      {loading ? <Loader /> : null}
      <Table
        stickyHeader
        stickyReserve={84}
        columns={columns}
        data={rows}
        getRowKey={(r: any) => r.id}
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
