import { useCallback, useEffect, useState } from 'react';
import { useAssetTabActive, useAssetTabLoaded } from './assetTabActive';
import { toast } from 'react-toastify';
import { FiCheckCircle, FiPlus, FiPlusCircle, FiXCircle } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

import Table from '../../utils/others/Table';
import Loader from '../../../common/Loader';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';

import httpService from '../../services/httpService';
import { API_ASSET_SETUP_URL } from '../../services/apiRoutes';

/**
 * The chart of accounts this module needs, in one list.
 *
 * ⚠️ WHY IT IS A TAB OF ITS OWN. A category can be saved with its rate and no
 * heads, and it simply cannot be depreciated afterwards — a fault nobody
 * discovers until the day the year is charged, and by then the answer ("go and
 * build four group heads under the right parents in the right order") is four
 * screens away. This screen names the requirement, says what is already there,
 * and makes only what is missing.
 *
 * ⚠️ IT NEVER OVERWRITES A CHOSEN HEAD. A category somebody has already pointed
 * at their own cost account keeps it; only empty columns are filled.
 *
 * The making is done by the server, in one transaction — see
 * AssetSetupController. Nothing here decides what a head should be.
 */

const BADGE = 'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold';

const ready = (t: TFunction, row: any) => {
  if (row.status === 'ok') {
    return (
      <span
        className={`${BADGE} border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300`}
      >
        <FiCheckCircle size={14} className="shrink-0" />
        {t('stockUi.assetChart.ready')}
      </span>
    );
  }

  if (row.status === 'missing') {
    return (
      <span
        className={`${BADGE} border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300`}
        title={row.detail}
      >
        <FiPlusCircle size={14} className="shrink-0" />
        {row.detail || t('stockUi.assetChart.willBeCreated')}
      </span>
    );
  }

  return (
    <span className={`${BADGE} border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300`}>
      <FiXCircle size={14} className="shrink-0" />
      {row.detail || t('stockUi.assetChart.cannotBeCreated')}
    </span>
  );
};

const nameColumn = (t: TFunction) => ({
  key: 'name',
  header: t('uiLabel.What'),
  render: (row: any) => (
    <div>
      <div className="text-[rgb(var(--c-text))]">{row.name}</div>
      <div className="text-xs text-gray-500 dark:text-gray-400">{t('stockUi.assetChart.under', { name: row.under })}</div>
    </div>
  ),
});

const stateColumn = (t: TFunction) => ({
  key: 'status',
  header: t('stockUi.assetChart.colState'),
  render: (row: any) => ready(t, row),
});

const AssetChartSetupTab = () => {
  const { t } = useTranslation();
  // False while this tab sits behind another one -- see assetTabActive.
  const active = useAssetTabActive();

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  // Tells the screen this tab has something to show -- see assetTabActive.
  useAssetTabLoaded(loading);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const res = await httpService.get(API_ASSET_SETUP_URL);
      setData(res?.data?.data?.data ?? res?.data?.data ?? {});
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('stockUi.assetChart.readFailed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Not while hidden, and again on every return to the front: the tab
    // stays mounted, and another tab may have changed what it shows.
    if (active) load();
  }, [load, active]);

  const create = async () => {
    setSaving(true);

    try {
      const res = await httpService.post(`${API_ASSET_SETUP_URL}/create`, {});
      // Shown for longer than the usual toast: the message names what was
      // actually made, which is the answer to "what did it just do to my chart".
      toast.success(res?.data?.message || t('uiLabel.Done'), { autoClose: 7000 });
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('stockUi.assetChart.createFailed'));
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) return <Loader />;

  const missing = Number(data?.missing ?? 0);

  return (
    <div>
      <p className="mb-3 rounded border border-[rgb(var(--c-border))] p-2.5 text-xs leading-snug text-gray-600 dark:text-gray-300">
        {t('stockUi.assetChart.intro')}
      </p>

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <ButtonLoading
          onClick={create}
          buttonLoading={saving}
          icon={<FiPlus size={16} />}
          label={t('stockUi.assetChart.createMissing')}
          variant="primary"
        />

        <span className="text-sm text-gray-600 dark:text-gray-300">
          {data?.ready
            ? t('stockUi.assetChart.allReady')
            : t('stockUi.assetChart.missingCount', { n: missing })}
        </span>
      </div>

      <h3 className="mb-2 text-sm font-semibold text-[rgb(var(--c-text))]">
        {t('stockUi.assetChart.groupsHeading')}
      </h3>
      <Table columns={[nameColumn(t), stateColumn(t)]} data={data?.groups ?? []} perPage={20} />

      <h3 className="mb-2 mt-4 text-sm font-semibold text-[rgb(var(--c-text))]">
        {t('stockUi.assetChart.sharedHeading')}
      </h3>
      <Table columns={[nameColumn(t), stateColumn(t)]} data={data?.heads ?? []} perPage={20} />

      <h3 className="mb-2 mt-4 text-sm font-semibold text-[rgb(var(--c-text))]">{t('stockUi.assetChart.categoriesHeading')}</h3>
      <Table
        columns={[
          {
            key: 'name',
            header: t('uiLabel.Category'),
            render: (row: any) => <span className="text-[rgb(var(--c-text))]">{row.name}</span>,
          },
          {
            key: 'missing',
            header: t('stockUi.assetChart.colMissing'),
            render: (row: any) => (
              <span className="text-xs text-amber-700 dark:text-amber-300">
                {row.missing.join(', ')}
              </span>
            ),
          },
        ]}
        data={data?.categories ?? []}
        perPage={20}
        noDataMessage={t('stockUi.assetChart.noneMissing')}
      />
    </div>
  );
};

export default AssetChartSetupTab;
