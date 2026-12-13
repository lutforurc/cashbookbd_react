import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { FiCheckSquare } from 'react-icons/fi';
import { toast } from 'react-toastify';
import Loader from '../../../common/Loader';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import httpService from '../../services/httpService';
import { API_CONTACT_DETAILS_LIST_URL } from '../../services/apiRoutes';
import ConfirmModal from '../../utils/components/ConfirmModalProps';
import InputElement from '../../utils/fields/InputElement';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Table from '../../utils/others/Table';
import { formatMobile, useMobileFormat } from '../../utils/utils-functions/mobileFormat';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { postReceipt } from './postReceipt';

type Entry = { amount: string; remarks: string };

/** Every party that owes the branch, with a box for what each one handed over. */
const DueCollection = () => {
  const { t } = useTranslation();
  const settings = useSelector((state: any) => state.settings);
  const mobileFormat = useMobileFormat();
  const [parties, setParties] = useState<any[]>([]);
  const [entries, setEntries] = useState<Record<number, Entry>>({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      // "> 0" is the list's own Balance filter; per_page 0 is the whole set.
      const { data } = await httpService.post(API_CONTACT_DETAILS_LIST_URL, { per_page: 0, page: 1, search: '> 0' });
      setParties((data?.data?.data?.data ?? []).filter((party: any) => party?.coa4_id));
    } catch {
      toast.error(t('uiLabel.Could not load the dues'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const edit = (id: number, field: keyof Entry, value: string) =>
    setEntries((all) => ({ ...all, [id]: { ...(all[id] ?? { amount: '', remarks: '' }), [field]: value } }));

  // What Save will post: every party with an amount, searched out or not.
  const picked = parties.filter((party) => Number(entries[party.id]?.amount) > 0);
  const total = picked.reduce((sum, party) => sum + Number(entries[party.id].amount), 0);

  const needle = search.trim().toLowerCase();
  const shown = needle
    ? parties.filter((party) => `${party.name} ${party.mobile ?? ''}`.toLowerCase().includes(needle))
    : parties;

  const save = async () => {
    setConfirming(false);
    if (saving) return;
    setSaving(true);
    let saved = 0;
    // One voucher each, one at a time, so every party gets their own receipt and
    // SMS. A saved row's amount is cleared at once: pressing Save again after a
    // failure posts only what is still unsaved.
    for (const party of picked) {
      try {
        await postReceipt(party, Number(entries[party.id].amount), entries[party.id].remarks);
        saved += 1;
        setEntries(({ [party.id]: _done, ...rest }) => rest);
      } catch (error: any) {
        toast.error(`${party.name}: ${error?.message || t('trxUi.saveError')}`);
      }
    }
    if (saved) toast.success(`${t('uiLabel.Receipts saved')}: ${saved}`);
    setSaving(false);
    await load();
  };

  const next = (index: number) => document.getElementById(`due-amount-${shown[index + 1]?.id}`)?.focus();

  const columns = [
    { key: 'sl', header: '#', width: '48px', render: (_row: any, index: number) => index + 1 },
    { key: 'name', header: t('uiLabel.Name') },
    { key: 'mobile', header: t('uiLabel.Mobile'), render: (row: any) => formatMobile(row.mobile, mobileFormat) || '-' },
    {
      key: 'balance',
      header: t('uiLabel.Balance'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => thousandSeparator(Number(row.balance)),
    },
    {
      key: 'amount',
      header: t('uiLabel.Receive'),
      render: (row: any, index: number) => (
        <InputElement
          id={`due-amount-${row.id}`}
          name={`due-amount-${row.id}`}
          type="number"
          className="text-right"
          value={entries[row.id]?.amount ?? ''}
          disabled={saving}
          onChange={(e) => edit(row.id, 'amount', e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && next(index)}
        />
      ),
    },
    {
      key: 'left',
      header: t('uiLabel.Remaining'),
      headerClass: 'text-right',
      cellClass: 'text-right',
      render: (row: any) => thousandSeparator(Number(row.balance) - Number(entries[row.id]?.amount || 0)),
    },
    {
      key: 'remarks',
      header: t('uiLabel.Notes'),
      render: (row: any) => (
        <InputElement
          id={`due-remarks-${row.id}`}
          name={`due-remarks-${row.id}`}
          value={entries[row.id]?.remarks ?? ''}
          disabled={saving}
          onChange={(e) => edit(row.id, 'remarks', e.target.value)}
        />
      ),
    },
  ];

  return (
    <div>
      <div className="mb-2 flex justify-center">
        <HelmetTitle title={t('uiLabel.Due Collection')} screen="due-collection" />
      </div>

      <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <div className="w-full sm:w-64">
          <InputElement
            id="due-search"
            name="due-search"
            placeholder={t('uiLabel.Search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-[rgb(var(--c-text-muted))]">
            {t('uiLabel.Trx Date')}: {settings?.data?.trx_dt}
          </span>
          <span className="font-semibold">
            {picked.length} / {thousandSeparator(total)}
          </span>
          <ButtonLoading
            onClick={() => (picked.length ? setConfirming(true) : toast.error(t('uiLabel.Enter the amount received')))}
            buttonLoading={saving}
            disabled={saving}
            label={t('uiLabel.Save')}
            icon={<FiCheckSquare />}
            className="px-6"
          />
        </div>
      </div>

      <div className="relative overflow-x-auto">
        {loading ? <Loader /> : null}
        <Table columns={columns} data={shown} className="" noDataMessage={t('uiLabel.No dues found')} />
      </div>

      <ConfirmModal
        show={confirming}
        title={t('uiLabel.Due Collection')}
        message={`${t('uiLabel.Save these receipts?')} ${picked.length} / ${thousandSeparator(total)}`}
        onCancel={() => setConfirming(false)}
        onConfirm={() => void save()}
      />
    </div>
  );
};

export default DueCollection;
