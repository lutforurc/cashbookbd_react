import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { FiEdit2, FiPlus, FiRefreshCcw, FiTrash2 } from 'react-icons/fi';
import { toast } from 'react-toastify';
import HelmetTitle from '../../utils/others/HelmetTitle';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import Checkbox from '../../utils/fields/Checkbox';
import Table from '../../utils/others/Table';
import thousandSeparator from '../../utils/utils-functions/thousandSeparator';
import { destroyReason, getProductInReasons, saveReason } from './productInSlice';
import ConfirmModal from '../../utils/components/ConfirmModalProps';

const emptyForm = { id: null as number | null, name: '', needs_party: false, sort: '' };

/**
 * Where the goods came from — the shop's own short list.
 *
 * ⚠️ THE REASONS LIVE IN ONE SHARED TABLE (`product_reasons`) with Product Out's,
 * separated by a `direction` (owner, 2026-10-16), but this screen and this
 * endpoint see only the `in` half — so the write-off reasons are not offered
 * here and cannot be filed under the wrong direction by mistake.
 *
 * `needs_party` is the reason's own answer to "does this owe a name?". A
 * customer handing something back does; goods found in a stock count do not. The
 * entry form reads it off this row, so adding a reason here is all it takes to
 * make the customer box appear on that reason and no other.
 */
const ProductInReason = () => {
  const dispatch = useDispatch<any>();
  const productIn = useSelector((s: any) => s.productIn);
  const reasons: any[] = Array.isArray(productIn?.reasons) ? productIn.reasons : [];

  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    dispatch(getProductInReasons());
  }, [dispatch]);

  const clearForm = () => setForm({ ...emptyForm });

  const handleSave = () => {
    if (!form.name.trim()) {
      toast.error('Give the reason a name');
      return;
    }

    setSaving(true);
    dispatch(
      saveReason(
        form.id,
        {
          name: form.name.trim(),
          needs_party: form.needs_party,
          sort: form.sort === '' ? 99 : Number(form.sort),
          is_active: true,
        },
        (response: any) => {
          if (response?.success) {
            toast.success(response?.message || 'Saved');
            clearForm();
            dispatch(getProductInReasons());
          } else {
            toast.error(response?.message || 'Save failed');
          }
          setSaving(false);
        },
      ),
    );
  };

  // The reason being asked about, in the voucher screens' ConfirmModal rather
  // than the browser's confirm() box.
  const [removeRow, setRemoveRow] = useState<any | null>(null);
  const [removing, setRemoving] = useState(false);

  const handleDelete = (row: any) => setRemoveRow(row);

  const handleRemoveConfirmed = () => {
    // ⚠️ A reason already used on a slip is retired, not deleted -- the server
    // decides that, and says which happened, because the old slips still have to
    // explain themselves.
    if (!removeRow) return;

    setRemoving(true);
    dispatch(
      destroyReason(removeRow.id, (response: any) => {
        if (response?.success) {
          toast.success(response?.message || 'Removed');
          dispatch(getProductInReasons());
        } else {
          toast.error(response?.message || 'Remove failed');
        }
        setRemoving(false);
        setRemoveRow(null);
      }),
    );
  };

  const columns = [
    {
      key: 'sl',
      header: 'Sl',
      headerClass: 'text-center w-16',
      cellClass: 'text-center w-16',
      render: (_row: any, index: number) => <span>{index + 1}</span>,
    },
    {
      key: 'name',
      header: 'Reason',
      render: (row: any) => <span>{row?.name || '-'}</span>,
    },
    {
      key: 'needs_party',
      header: 'Asks for a name',
      headerClass: 'text-center w-40',
      cellClass: 'text-center w-40',
      render: (row: any) => <span>{Number(row?.needs_party) === 1 ? 'Yes' : 'No'}</span>,
    },
    {
      key: 'sort',
      header: 'Order',
      headerClass: 'text-right w-24',
      cellClass: 'text-right w-24',
      render: (row: any) => <span>{thousandSeparator(Number(row?.sort || 0))}</span>,
    },
    {
      key: 'is_active',
      header: 'Offered',
      headerClass: 'text-center w-28',
      cellClass: 'text-center w-28',
      // A retired reason still explains the slips that used it, so it stays in
      // the list and stops being offered on the form.
      render: (row: any) => <span>{Number(row?.is_active) === 1 ? 'Yes' : 'Retired'}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      headerClass: 'text-center w-28',
      cellClass: 'text-center w-28',
      render: (row: any) => (
        <div className="flex items-center justify-center gap-2">
          <Button
            type="button"
            onClick={() =>
              setForm({
                id: Number(row.id),
                name: row.name || '',
                needs_party: Number(row.needs_party) === 1,
                sort: String(row.sort ?? ''),
              })
            }
            title="Edit"
            className="text-green-600 hover:text-green-800"
          >
            <FiEdit2 className="cursor-pointer text-lg" />
          </Button>
          <Button
            type="button"
            onClick={() => handleDelete(row)}
            title="Remove"
            className="text-red-500 hover:text-red-700"
          >
            <FiTrash2 className="cursor-pointer text-lg" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <HelmetTitle title="Product In Reasons" />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 items-end mb-4">
        <InputElement
          id="name"
          name="name"
          label="Reason"
          placeholder="e.g. গুদামে হিসাব করে পাওয়া গেছে"
          value={form.name}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
            setForm((prev) => ({ ...prev, name: e.target.value }))
          }
          className="w-full "
        />
        <InputElement
          id="sort"
          name="sort"
          type="number"
          label="Order"
          placeholder="99"
          value={form.sort}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
            setForm((prev) => ({ ...prev, sort: e.target.value }))
          }
          className="w-full "
        />
        <Checkbox
          id="needs_party"
          name="needs_party"
          label="This one asks who it came from"
          checked={form.needs_party}
          onChange={() => setForm((prev) => ({ ...prev, needs_party: !prev.needs_party }))}
          labelClassName="cursor-pointer text-sm"
          className="pb-2"
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 mb-4">
        <ButtonLoading
          onClick={handleSave}
          buttonLoading={saving}
          label={form.id ? 'Update' : 'Add'}
          className="whitespace-nowrap text-center mr-0 py-2"
          icon={form.id ? <FiEdit2 className="text-lg mr-2" /> : <FiPlus className="text-lg mr-2" />}
        />
        <ButtonLoading
          onClick={clearForm}
          buttonLoading={false}
          label="Clear"
          className="whitespace-nowrap text-center mr-0 py-2"
          icon={<FiRefreshCcw className="text-lg mr-2" />}
        />
      </div>

      <Table columns={columns} data={reasons} className="" noDataMessage="No reason yet" />

      <ConfirmModal
        show={removeRow !== null}
        title="Remove Reason"
        message={
          <>
            Are you sure you want to remove the reason
            <span className="block font-bold mt-1">"{removeRow?.name}" ?</span>
            <span className="mt-2 block text-sm text-gray-500 dark:text-gray-400">
              A reason already used on a slip is retired rather than deleted.
            </span>
          </>
        }
        confirmLabel="Remove"
        loading={removing}
        onCancel={() => setRemoveRow(null)}
        onConfirm={handleRemoveConfirmed}
        className="bg-danger hover:bg-danger/90"
      />
    </div>
  );
};

export default ProductInReason;
