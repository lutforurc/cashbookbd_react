import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { FiRefreshCw } from 'react-icons/fi';

import { TABLE_HEAD } from '../../../theme/surfaceStyles';
import { buttonClass } from '../../../theme/buttonStyles';
import { Button } from '../../../pages/UiElements/CustomButtons';
import httpService from '../../services/httpService';
import { API_ADMIN_TENANT_SIZES_URL } from '../../services/apiRoutes';
import { Badge, when } from './tenantKit';

const size = (bytes: number) =>
  bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(2)} GB` : `${(bytes / 1024 ** 2).toFixed(1)} MB`;

/** How much room each client takes. Only on the owner's admin host. */
const ClientSizes = () => {
  const allowed = useSelector((state: any) => Boolean(state.settings?.data?.is_tenant_admin));
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const load = async (fresh = false) => {
    setLoading(true);
    try {
      const response = await httpService.get(API_ADMIN_TENANT_SIZES_URL, { params: fresh ? { fresh: 1 } : {} });
      setData(response?.data?.data?.data ?? null);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not read client sizes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (allowed) load();
  }, [allowed]);

  if (!allowed) return null;

  const rows: any[] = data?.clients ?? [];
  const most = Math.max(1, ...rows.map((r) => r.database + r.files));

  return (
    <div className="mt-4 overflow-hidden rounded-lg border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] text-slate-900 shadow-default dark:text-[rgb(var(--c-text))]">
      <div className="flex items-center justify-between gap-2 border-b border-[rgb(var(--c-border))] px-4 py-3">
        <div>
          <h2 className="text-lg font-bold">Space used by client</h2>
          {data ? <p className="text-xs text-slate-500">Read at {when(data.read_at)}</p> : null}
        </div>
        <Button type="button" onClick={() => load(true)} className={buttonClass('outline', 'w-8 shrink-0')} aria-label="Read again">
          <FiRefreshCw className={loading ? 'animate-spin' : ''} />
        </Button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead className={`${TABLE_HEAD} text-xs font-bold uppercase`}>
            <tr>
              {['#', 'Client', 'Database', 'Files', 'Total', ''].map((head, i) => (
                <th key={i} className="px-4 py-3 text-left">{head}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-strokedark">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">{loading ? 'Loading...' : 'Nothing to show.'}</td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr key={row.client}>
                  <td className="px-4 py-2 text-slate-500">{index + 1}</td>
                  <td className="px-4 py-2"><Badge text={row.client} /></td>
                  <td className="px-4 py-2">{size(row.database)}</td>
                  <td className="px-4 py-2">{size(row.files)}</td>
                  <td className="px-4 py-2 font-semibold">{size(row.database + row.files)}</td>
                  <td className="w-1/3 px-4 py-2">
                    <div className="h-2 rounded-full bg-blue-500" style={{ width: `${Math.max(1, ((row.database + row.files) / most) * 100)}%` }} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ClientSizes;
