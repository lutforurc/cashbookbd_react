import thousandSeparator from "../utils-functions/thousandSeparator";

// PurchaseChangesTable.jsx
const PurchaseChangesTable = ({ summary }) => {
  if (!summary?.length) return null;

  return (
    <>
      <h4 className="font-semibold mb-2 text-blue-600 dark:text-blue-400">
        Purchase Summary Changes
      </h4>

      <table className="w-full text-sm border mb-4 border-[rgb(var(--c-border))]">
        <thead className="bg-[rgb(var(--c-table-head))] text-[rgb(var(--c-text))]">
          <tr>
            <th className="border px-2 py-1 border-[rgb(var(--c-border))]">Field</th>
            <th className="border px-2 py-1 border-[rgb(var(--c-border))]">Before</th>
            <th className="border px-2 py-1 border-[rgb(var(--c-border))]">After</th>
          </tr>
        </thead>
        <tbody>
          {summary.map((c, i) => (
            <tr key={i}>
              <td className="border px-2 py-1 border-[rgb(var(--c-border))]">{c.field}</td>
              <td className="border px-2 py-1 text-red-600 border-[rgb(var(--c-border))]">{ thousandSeparator( c.old)}</td>
              <td className="border px-2 py-1 text-green-600 border-[rgb(var(--c-border))]">{thousandSeparator(c.new)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
};

export default PurchaseChangesTable;
