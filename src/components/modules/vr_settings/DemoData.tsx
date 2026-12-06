import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { FiRefreshCcw } from 'react-icons/fi';
import { toast } from 'react-toastify';

import HelmetTitle from '../../utils/others/HelmetTitle';
import Loader from '../../../common/Loader';
import Table from '../../utils/others/Table';
import ConfirmModal from '../../utils/components/ConfirmModalProps';
import InputElement from '../../utils/fields/InputElement';
import { ButtonLoading, ROW_ACTION_BUTTON_CLASS } from '../../../pages/UiElements/CustomButtons';

import httpService from '../../services/httpService';
import { API_DEMO_REFRESH_URL, API_DEMO_STATUS_URL } from '../../services/apiRoutes';

/**
 * VR Settings -> Demo Data. User 1 only, and only where the API says the host
 * is staging (or local development). Refreshing wipes the demo branch and
 * builds it again dated up to today, so it asks three times and the last time
 * needs DELETE typed. The API checks every lock again on its side.
 */
const DemoData = () => {
  const { t } = useTranslation('common');
  const settings = useSelector((s: any) => s.settings);
  const isUserOne = Number(settings?.data?.user?.id) === 1;

  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState<string | null>(null);
  // Which recipe is being confirmed, and at which of the three steps.
  const [pending, setPending] = useState<any>(null);
  const [step, setStep] = useState(0);
  const [typed, setTyped] = useState('');

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const res = await httpService.get(API_DEMO_STATUS_URL);
      setStatus(res?.data?.data ?? null);
    } catch (error: any) {
      setStatus(null);
      toast.error(error?.response?.data?.message || t('demoData.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (isUserOne) load();
    else setLoading(false);
  }, [isUserOne, load]);

  const close = () => {
    setPending(null);
    setStep(0);
    setTyped('');
  };

  const open = (row: any) => {
    setPending(row);
    setStep(1);
    setTyped('');
  };

  const refresh = async () => {
    const row = pending;
    close();

    if (!row) return;

    setRunning(row.key);

    try {
      const res = await httpService.post(API_DEMO_REFRESH_URL, { recipe: row.key, confirm: 'DELETE' });

      if (res?.data?.success === false) {
        toast.error(res?.data?.error?.message || res?.data?.message || t('demoData.refreshFailed'));
      } else {
        toast.success(t('demoData.refreshed', { name: row.name }));
      }
    } catch (error: any) {
      toast.error(
        error?.response?.data?.error?.message || error?.response?.data?.message || t('demoData.refreshFailed'),
      );
    } finally {
      setRunning(null);
      await load();
    }
  };

  if (!isUserOne) {
    return <div className="p-4 text-sm">{t('demoData.onlyOwner')}</div>;
  }

  if (loading && !status) return <Loader />;

  const recipes: any[] = Array.isArray(status?.recipes) ? status.recipes : [];

  const columns = [
    {
      key: 'name',
      header: t('demoData.business'),
      render: (row: any) => <div className="font-medium">{row.name}</div>,
    },
    {
      key: 'branch_name',
      header: t('demoData.branch'),
      render: (row: any) => <div>{row.branch_name || t('demoData.notCreated')}</div>,
    },
    {
      key: 'login',
      header: t('demoData.login'),
      render: (row: any) => <div>{row.login}</div>,
    },
    {
      key: 'last_refreshed',
      header: t('demoData.lastRefreshed'),
      width: '140px',
      render: (row: any) => <div>{row.last_refreshed || t('demoData.never')}</div>,
    },
    {
      key: 'action',
      header: t('demoData.action'),
      width: '190px',
      render: (row: any) => (
        <ButtonLoading
          size="sm"
          variant="primary"
          label={t('demoData.refresh')}
          buttonLoading={running === row.key}
          disabled={running !== null || !status?.allowed}
          onClick={() => open(row)}
          className={`rounded ${ROW_ACTION_BUTTON_CLASS}`}
        />
      ),
    },
  ];

  const warnings = ['', t('demoData.confirm1'), t('demoData.confirm2'), t('demoData.confirm3')];

  return (
    <div>
      <HelmetTitle title={t('demoData.title')} />

      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <p className="max-w-3xl text-sm text-body dark:text-bodydark">{t('demoData.intro')}</p>
        <ButtonLoading
          onClick={load}
          buttonLoading={loading}
          label={t('demoData.reload')}
          icon={<FiRefreshCcw className="mr-2" />}
        />
      </div>

      {status && !status.allowed ? (
        <div className="mb-3 rounded border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          {t('demoData.notAllowed')}
          {status.reason ? ` (${status.reason})` : ''}
        </div>
      ) : null}

      {running ? (
        <div className="mb-3 rounded border border-[rgb(var(--c-border))] px-3 py-2 text-sm">
          {t('demoData.running')}
        </div>
      ) : null}

      <Table columns={columns} data={status?.allowed ? recipes : []} noDataMessage={t('demoData.noRecipes')} />

      <ConfirmModal
        show={Boolean(pending) && step > 0}
        title={t('demoData.confirmTitle', { step, total: 3 })}
        confirmLabel={t('demoData.yes')}
        cancelLabel={t('demoData.no')}
        disabled={step === 3 && typed !== 'DELETE'}
        onCancel={close}
        onConfirm={() => (step < 3 ? setStep(step + 1) : refresh())}
        message={
          <div>
            <div className="text-sm text-body dark:text-bodydark">{pending?.name}</div>
            <div className="mt-2 rounded border border-danger/40 bg-danger/10 px-3 py-2 font-semibold text-danger">
              {warnings[step]}
            </div>
            {step === 3 ? (
              <div className="mt-3">
                <InputElement
                  id="demo-confirm-delete"
                  label={t('demoData.typeDelete')}
                  value={typed}
                  autoComplete="off"
                  onChange={(e) => setTyped(e.target.value)}
                />
              </div>
            ) : null}
          </div>
        }
      />
    </div>
  );
};

export default DemoData;
