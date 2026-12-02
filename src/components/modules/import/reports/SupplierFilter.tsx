import { useTranslation } from 'react-i18next';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';

type Option = { value: any; label: any } | null;

/** The supplier box the import file uses (a party head), clearable to mean all. */
const SupplierFilter = ({ value, onChange }: { value: Option; onChange: (o: Option) => void }) => {
  const { t } = useTranslation('common');
  return (
    <div className="w-full md:w-64">
      <div className="flex items-center justify-between">
        <label className="text-sm text-[rgb(var(--c-text))]">{t('importFile.supplier')}</label>
        {/* The box has no clear cross of its own. */}
        {value && (
          <button type="button" onClick={() => onChange(null)} className="text-xs text-[rgb(var(--c-primary))] hover:underline">
            {t('importReport.allSuppliers')}
          </button>
        )}
      </div>
      <DdlMultiline
        // A null value falls back to the box's own memory; a new key forgets it.
        key={value ? 'picked' : 'all'}
        id="importReportSupplier"
        name="supplier"
        acType="3"
        placeholder={t('importReport.allSuppliers')}
        value={value}
        onSelect={(o: any) => onChange(o?.value ? { value: o.value, label: o.label } : null)}
      />
    </div>
  );
};

export default SupplierFilter;
