import thousandSeparator from "../utils-functions/thousandSeparator";

// PurchaseItemsChanges.jsx
const PurchaseItemsChanges = ({ items }) => {
  if (!items?.length) return null;

  return (
    <>
      <h4 className="font-semibold mb-2 text-blue-600 dark:text-blue-400">
        Purchase Items Changes
      </h4>

      <table className="w-full text-sm border mb-4 border-[rgb(var(--c-border))]">
        <thead className="bg-[rgb(var(--c-table-head))] text-[rgb(var(--c-text))]">
          <tr>
            <th className="border px-2 py-1 border-[rgb(var(--c-border))]">Product</th>
            <th className="border px-2 py-1 border-[rgb(var(--c-border))]">Qty (Before)</th>
            <th className="border px-2 py-1 border-[rgb(var(--c-border))]">Qty (After)</th>
            <th className="border px-2 py-1 border-[rgb(var(--c-border))]">Price (Before)</th>
            <th className="border px-2 py-1 border-[rgb(var(--c-border))]">Price (After)</th>
          </tr>
        </thead>
        <tbody>
          {items.map((r) => (
            <tr key={r.product_id}>
              <td className="border px-2 py-1 border-[rgb(var(--c-border))]">
                {r.product_name ?? r.product_id}
              </td>
              <td className="border px-2 py-1 text-right text-red-600 border-[rgb(var(--c-border))]">
                {r.old_quantity}
              </td>
              <td className="border px-2 py-1 text-right text-green-600 border-[rgb(var(--c-border))]">
                {r.new_quantity}
              </td>
              <td className="border px-2 py-1 text-right text-red-600 border-[rgb(var(--c-border))]">
                { thousandSeparator(r.old_price)}
              </td>
              <td className="border px-2 py-1 text-right text-green-600 border-[rgb(var(--c-border))]">
                { thousandSeparator(r.new_price)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
};

export default PurchaseItemsChanges;
