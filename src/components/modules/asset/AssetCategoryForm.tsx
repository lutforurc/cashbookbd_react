import { FiSave } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';

import InputElement from '../../utils/fields/InputElement';
import DdlMultiline from '../../utils/utils-functions/DdlMultiline';
import { matchesWords } from '../../utils/utils-functions/searchText';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { FIELD_HELP, FIELD_LABEL } from '../../../theme/fieldStyles';

/**
 * A category being typed: its rate, and the four heads its money moves through.
 *
 * Lifted out of AssetCategoriesTab, which was carrying the list and the form at
 * once and could no longer be read end to end. The tab keeps what it is for —
 * reading the categories, saving one, removing one — and this keeps the boxes.
 * The same split AssetRegisterTab already makes with AssetCarePanel.
 *
 * ⚠️ IT OWNS NO STATE. The draft lives in the tab, because the tab is what
 * saves it and what has to blank it afterwards; a copy held here would be the
 * second answer to "what is being typed" and the two would part company the
 * first time an edit was opened from a row. Everything arrives through props
 * and every keystroke leaves through onChange.
 */

export interface AssetCategoryFormProps {
  /** The draft. Held by the tab — see the note above. */
  form: any;
  onChange: (next: any) => void;
  onSave: () => void;
  saving: boolean;
  /**
   * ⚠️ Two lists, and they are not interchangeable. The cost and the
   * accumulated depreciation belong to the balance sheet, the yearly charge and
   * the gain or loss on sale to the profit and loss. "Depreciation" is a word
   * that appears in both halves, and two heads pointed the wrong way round
   * would run the books backwards with nothing on screen looking odd.
   */
  balanceSheetHeads: any[];
  expenseHeads: any[];
}

interface HeadOption {
  value: string;
  label: string;
}

/**
 * A chart head as a dropdown line.
 *
 * ⚠️ THE FIRST LINE IS NAMED, NOT BLANK, because it is no longer "nothing". The
 * server makes the head on save — under the right group and on the right side
 * of the accounts — so the box says what leaving it empty will do. It came
 * across with the form because it is a label, not data.
 */
const headOptions = (heads: any[], madeOnSave: string): HeadOption[] => [
  { value: '', label: madeOnSave },
  ...heads.map((head: any) => ({
    value: String(head.id),
    label: `${head.name} — ${head.group_name}`,
  })),
];

/**
 * The list is already in hand — the tab loaded both halves of the chart when
 * it opened — so "searching" is a filter over it, not a round trip. Wrapped in
 * a promise only because the dropdown's fetcher is written for one.
 */
const searchHeads = (heads: any[], madeOnSave: string) => {
  const options = headOptions(heads, madeOnSave);
  return (typed: string) => {
    return Promise.resolve(options.filter((option) => matchesWords(option.label, typed)));
  };
};

interface HeadPickerProps {
  id: string;
  label: string;
  heads: any[];
  value: any;
  onPick: (value: string) => void;
  description: string;
}

/**
 * One head box: label, a searchable dropdown, and the line saying what the
 * choice decides — the same frame DropdownCommon draws, with typing added.
 * A chart of a few hundred heads is no longer a list to scroll.
 */
const HeadPicker = ({ id, label, heads, value, onPick, description }: HeadPickerProps) => {
  const { t } = useTranslation();
  const madeOnSave = t('stockUi.assetCategory.madeOnSave');
  const chosen = headOptions(heads, madeOnSave).find((option) => option.value === String(value ?? '')) ?? null;

  return (
    <div className="w-full">
      <label htmlFor={id} className={`${FIELD_LABEL} text-left text-sm`}>
        {label}
      </label>
      {/* ⚠️ Keyed on the list's size. The dropdown fills its opening menu
          ONCE, when it mounts — and a reload on ?form=new mounts it before
          the chart has arrived, so it would open empty for good. A new key
          when the heads land mounts it again, over the full list. */}
      <DdlMultiline
        key={heads.length}
        id={id}
        name={id}
        fetchOptions={searchHeads(heads, madeOnSave)}
        defaultOptions
        value={chosen}
        onSelect={(option: any) => onPick(option?.value ?? '')}
        placeholder={madeOnSave}
      />
      <p className={FIELD_HELP}>{description}</p>
    </div>
  );
};

const AssetCategoryForm = ({
  form,
  onChange,
  onSave,
  saving,
  balanceSheetHeads,
  expenseHeads,
}: AssetCategoryFormProps) => {
  const { t } = useTranslation();
  /** One field of the draft, leaving the rest alone. */
  const set = (field: string) => (event: any) =>
    onChange({ ...form, [field]: event.target.value });

  /** The same, for a head picked from a dropdown rather than typed. */
  const pick = (field: string) => (value: string) => onChange({ ...form, [field]: value });

  return (
    <div className="mb-4 rounded border border-[rgb(var(--c-border))] p-3">
      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        <InputElement
          id="asset_category_name"
          name="name"
          label={t('uiLabel.Category')}
          placeholder={t('uiLabel.Vehicles')}
          value={form.name}
          onChange={set('name')}
        />
        <InputElement
          id="asset_category_code"
          name="code"
          label={t('uiLabel.Code')}
          placeholder="VEH"
          value={form.code ?? ''}
          onChange={set('code')}
          description={t('stockUi.assetCategory.codeHelp')}
        />
        <InputElement
          id="asset_category_rate"
          name="rate"
          label={t('uiLabel.Rate %')}
          type="number"
          min={0}
          max={100}
          placeholder="20"
          value={String(form.rate ?? '')}
          onChange={set('rate')}
          description={t('stockUi.assetCategory.rateHelp')}
        />
        <InputElement
          id="asset_category_residual"
          name="residual_value"
          label={t('stockUi.assetCategory.colStopsAt')}
          type="number"
          min={0}
          value={String(form.residual_value ?? 1)}
          onChange={set('residual_value')}
          description={t('stockUi.assetCategory.stopsAtHelp')}
        />
      </div>

      {/* The four heads on one line: one per column where there is room,
          two by two on a tablet, stacked on a phone. Balance sheet on the
          left, profit and loss on the right — the order the money moves.

          ⚠️ HIDDEN ON A NEW CATEGORY. Four boxes reading "Made on save" are
          four questions nobody entering "Vehicle, 20%" is being asked — the
          server makes them. They appear on an edit, where there are real heads
          to look at, and are shown rather than asked for. */}
      {form.id ? (
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <HeadPicker
          id="asset_coa4_id"
          label={t('stockUi.assetCategory.assetHead')}
          heads={balanceSheetHeads}
          value={form.asset_coa4_id}
          onPick={pick('asset_coa4_id')}
          description={t('stockUi.assetCategory.assetHeadHelp')}
        />
        <HeadPicker
          id="accum_dep_coa4_id"
          label={t('uiLabel.Accumulated depreciation')}
          heads={balanceSheetHeads}
          value={form.accum_dep_coa4_id}
          onPick={pick('accum_dep_coa4_id')}
          description={t('stockUi.assetCategory.accumHelp')}
        />
        <HeadPicker
          id="dep_expense_coa4_id"
          label={t('stockUi.assetCategory.depCharge')}
          heads={expenseHeads}
          value={form.dep_expense_coa4_id}
          onPick={pick('dep_expense_coa4_id')}
          description={t('stockUi.assetCategory.depChargeHelp')}
        />
        {/* ⚠️ THE FOURTH HEAD, AND IT ARRIVED LATE. The first three are what
            depreciation needs; this one is what SELLING needs, and a category
            can be perfectly able to depreciate and unable to dispose. Without
            it on this form there was no way to give a category its gain-or-loss
            head at all, so the disposal panel refused every sale with a
            message pointing at a box that did not exist. */}
        <HeadPicker
          id="disposal_coa4_id"
          label={t('stockUi.assetCategory.disposalHead')}
          heads={expenseHeads}
          value={form.disposal_coa4_id}
          onPick={pick('disposal_coa4_id')}
          description={t('stockUi.assetCategory.disposalHelp')}
        />
        </div>
      ) : (
        <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
          {t('stockUi.assetCategory.headsMadeOnSave')}
        </p>
      )}

      <div className="mt-2">
        <InputElement
          id="asset_category_notes"
          name="notes"
          label={t('uiLabel.Note')}
          placeholder={t('stockUi.assetCategory.notePlaceholder')}
          value={form.notes ?? ''}
          onChange={set('notes')}
        />
      </div>

      {/* ⚠️ The two things somebody typing a rate needs told, and neither is
          obvious from the form: the charge falls every year rather than
          staying flat, and a rate changed later does not reach back. */}
      <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
        {t('stockUi.assetCategory.reducingHelp')}
      </p>

      {/* ⚠️ "Update" on an edit, because the two are different acts and the
          row already exists: Save reads as "this is new" to the person
          pressing it. The id in the draft is what tells them apart. */}
      <div className="mt-3">
        <ButtonLoading
          onClick={onSave}
          buttonLoading={saving}
          icon={<FiSave className="h-5 w-5" />}
          label={form.id ? t('uiLabel.Update') : t('uiLabel.Save')}
          variant="primary"
        />
      </div>
    </div>
  );
};

export default AssetCategoryForm;
