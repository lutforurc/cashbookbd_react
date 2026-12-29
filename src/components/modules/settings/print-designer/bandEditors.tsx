import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  FiChevronDown,
  FiChevronUp,
  FiEye,
  FiEyeOff,
  FiMenu,
  FiMinus,
  FiSliders,
  FiTrash2,
} from 'react-icons/fi';
import { Button } from '../../../../pages/UiElements/CustomButtons';
import ToggleSwitch from '../../../utils/utils-functions/ToggleSwitch';
import { FIELD_TEXTAREA, fieldClass } from '../../../../theme/fieldStyles';
import { Input, Select, Textarea } from '../../../utils/fields/FormControls';
import {
  Align,
  DocType,
  FIELD_GROUP_NAMES,
  FieldGroup,
  InfoBand,
  InfoItem,
  InstallmentBand,
  OrderItemsBand,
  NotesBand,
  SignatureBand,
  SpacerBand,
  TableBand,
  TableColumn,
  TitleBand,
  TotalsBand,
  Valign,
  RULE_FIELD,
  RULE_SPACE,
  fieldName,
  fieldsFor,
  isNumericField,
  lineFieldsFor,
  DESCRIPTION_TOKENS,
  PRODUCT_TOKENS,
  LEDGER_PRODUCT_TOKENS,
  composedPattern,
  isComposedField,
  SCREEN_LINE_COLORS,
  OWN_FORMAT_DEFAULTS,
  DEFAULT_ORDER_ITEM_COLUMNS,
  unitFittingsColumns,
} from '../../../utils/print-designer/printTemplate';

/**
 * Which paper is being designed.
 *
 * ⚠️ Context rather than a prop, and it is worth saying why: the doc type is
 * needed only by FieldPicker, four levels down inside band editors that have no
 * other reason to know about it. Threading it through would put a `docType` on
 * five component signatures whose job is to draw a form -- and the sixth one
 * added later would be the one that forgets it and quietly offers a challan's
 * fields on a hotel bill.
 *
 * The default is the sales challan, so every existing caller keeps working
 * without a provider.
 *
 * ⚠️ Declared ONCE, further down beside useDocType(). Both branches wrote this
 * context and the merge brought in both copies -- two exports of the same name
 * in one module, which is a duplicate declaration rather than a duplicated
 * comment.
 */

/**
 * The controls for one band of a print template.
 *
 * Kept apart from the designer page itself because the page is already the
 * arrangement of three panels and a preview, and each band type needs a small
 * form of its own -- seven of them inlined there would bury the arrangement.
 */

/* ------------------------------------------------------------------ */
/* Shared bits                                                         */
/* ------------------------------------------------------------------ */

export const PANEL =
  'rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-3 shadow-default';

export const SUB_LABEL =
  'mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400';

const CONTROL = fieldClass(undefined, 'w-full text-sm');
const IS_ORDER_DOC = (docType: string) => docType === 'sales_order' || docType === 'order_transaction';

const ALIGN_OPTIONS: { id: Align; name: string }[] = [
  { id: 'left', name: 'Left' },
  { id: 'center', name: 'Centre' },
  { id: 'right', name: 'Right' },
];

/**
 * Vertical alignment, plus the state of not having chosen one.
 *
 * ⚠️ "Auto" is not "Top". The renderer's own answer depends on what the cell
 * holds -- top where the cell is a list, middle where it is a single figure --
 * so a column left on Auto follows that, and one set to Top is pinned to the
 * top of every row whether it holds a list or not.
 */
const VALIGN_OPTIONS: { id: Valign | ''; name: string }[] = [
  { id: '', name: 'Auto' },
  { id: 'top', name: 'Top' },
  { id: 'middle', name: 'Middle' },
  { id: 'bottom', name: 'Bottom' },
];

export const AlignPicker: React.FC<{
  value: Align;
  onChange: (value: Align) => void;
  label?: string;
}> = ({ value, onChange, label = 'Align' }) => {
  const { t } = useTranslation('common');
  return (
  <div>
    <span className={SUB_LABEL}>{label}</span>
    <Select
      value={value}
      onChange={(event) => onChange(event.target.value as Align)}
      className={CONTROL}
    >
      {ALIGN_OPTIONS.map((option) => (
        <option key={option.id} value={option.id}>
          {t(`uiLabel.${option.name}`)}
        </option>
      ))}
    </Select>
  </div>
  );
};

export const CheckRow: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint?: string;
}> = ({ checked, onChange, label, hint }) => (
  // The theme's switch (owner, 6 Dec 2026), the hint under its caption.
  // No nowrap: the caption wraps only when its column is too narrow for it
  // (a 1024px screen, where the switches share a line with the margins).
  <div className="max-w-full shrink-0 py-1">
    <ToggleSwitch checked={checked} onChange={onChange} label={label} />
    {hint ? (
      <span className="block pl-12 text-xs text-slate-500 dark:text-slate-400">{hint}</span>
    ) : null}
  </div>
);

export const NumberBox: React.FC<{
  value: number;
  onChange: (value: number) => void;
  label: string;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
}> = ({ value, onChange, label, min = 0, max = 999, step = 1, hint }) => (
  <div>
    <span className={SUB_LABEL}>{label}</span>
    <Input
      type="number"
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={(event) => {
        const next = Number(event.target.value);
        onChange(Number.isFinite(next) ? Math.min(max, Math.max(min, next)) : min);
      }}
      className={CONTROL}
    />
    {hint ? (
      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{hint}</p>
    ) : null}
  </div>
);

/**
 * The "add a field" control.
 *
 * Grouped by what the field is about rather than listed as forty names,
 * because a tenant looking for the driver's mobile looks under Transport and
 * not under M. Fields already on the paper are still offered: a challan that
 * prints the invoice number twice -- once at the top, once beside the total --
 * is a real thing people ask for.
 */
/**
 * Which paper the editors are describing.
 *
 * A context rather than a prop threaded through every band editor. The doc type
 * is needed in exactly two leaves -- the field picker and the signature row's
 * field select -- and passing it down through eight editors that have no use
 * for it would be eight signatures widened to carry one value past them.
 *
 * The default is the challan, so an editor rendered outside a provider behaves
 * as it did before this existed rather than showing an empty field list.
 */
export const DocTypeContext = React.createContext<DocType>('sales_challan');

export const useDocType = () => React.useContext(DocTypeContext);

export const FieldPicker: React.FC<{
  onPick: (key: string) => void;
  source?: 'info' | 'line';
  label?: string;
  /** Groups this band has no way to print, kept off its list. */
  excludeGroups?: FieldGroup[];
}> = ({ onPick, source = 'info', label = 'Add a field', excludeGroups }) => {
  const docType = useDocType();
  const { t } = useTranslation('common');
  // A salary sheet's rows are employees, not products.
  const groupName = (group: string) =>
    docType === 'salary_sheet' && group === 'line'
      ? t('uiLabel.Employee line')
      : FIELD_GROUP_NAMES[group as FieldGroup] ?? group;
  // ⚠️ The paper's OWN catalogue. A hotel money receipt offers no tax field and
  // no table column at all, and that absence is what stops a receipt turning
  // into a VAT invoice -- see HOTEL_RECEIPT_FIELDS. An order's list holds no
  // vehicle number and a challan's holds no order rate, for the same reason.
  const catalog = (source === 'line' ? lineFieldsFor(docType) : fieldsFor(docType)).filter(
    (field) => !excludeGroups?.includes(field.group),
  );
  const groups = catalog.reduce<Record<string, typeof catalog>>((map, field) => {
    (map[field.group] ||= []).push(field);
    return map;
  }, {});

  return (
    <Select
      value=""
      onChange={(event) => {
        if (event.target.value) onPick(event.target.value);
      }}
      className={CONTROL}
    >
      <option value="">{label}…</option>
      {Object.entries(groups).map(([group, fields]) => (
        <optgroup key={group} label={groupName(group)}>
          {fields.map((field) => (
            <option key={field.key} value={field.key}>
              {field.name}
            </option>
          ))}
        </optgroup>
      ))}
    </Select>
  );
};

/* ------------------------------------------------------------------ */
/* A draggable row                                                     */
/* ------------------------------------------------------------------ */

type DragState = { id: string; over: string | null } | null;

export const useRowDrag = () => {
  const [drag, setDrag] = React.useState<DragState>(null);

  /**
   * The payload is set first because Firefox starts no drag without one, and
   * the state that dims the row is deferred a tick: re-rendering the element
   * the browser is still taking its drag image from cancels the drag outright.
   * Learned the hard way on the sidebar arrangement screen.
   */
  const handlers = (id: string, onDrop: (draggedId: string, overId: string) => void) => ({
    draggable: true,
    onDragStart: (event: React.DragEvent) => {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', id);
      setTimeout(() => setDrag({ id, over: null }), 0);
    },
    onDragOver: (event: React.DragEvent) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      setDrag((current) =>
        current?.over === id ? current : { id: current?.id ?? '', over: id },
      );
    },
    onDrop: (event: React.DragEvent) => {
      event.preventDefault();
      const dragged = drag?.id || event.dataTransfer.getData('text/plain');
      if (dragged && dragged !== id) onDrop(dragged, id);
      setDrag(null);
    },
    onDragEnd: () => setDrag(null),
  });

  const rowClass = (id: string) =>
    'flex cursor-grab items-center gap-2 rounded-sm border px-2 py-1.5 text-sm active:cursor-grabbing ' +
    (drag?.id === id
      ? 'border-primary bg-gray-100 opacity-60 dark:bg-meta-4'
      : drag?.over === id && drag?.id
        ? 'border-primary bg-gray-100 dark:bg-meta-4'
        : 'border-[rgb(var(--c-border))]');

  return { handlers, rowClass, dragging: Boolean(drag) };
};

/** Moves `dragged` to where `over` sits, keeping everything else in order. */
export const reorder = <T,>(list: T[], from: number, to: number): T[] => {
  if (from < 0 || to < 0 || from === to) return list;
  const next = list.slice();
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
};

const MoveButtons: React.FC<{
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
}> = ({ index, count, onMove }) => (
  <>
    <Button
      type="button"
      draggable={false}
      title="Move up"
      disabled={index === 0}
      onClick={() => onMove(index, index - 1)}
      className="rounded p-1 hover:bg-gray-100 disabled:opacity-30 dark:hover:bg-meta-4"
    >
      <FiChevronUp />
    </Button>
    <Button
      type="button"
      draggable={false}
      title="Move down"
      disabled={index === count - 1}
      onClick={() => onMove(index, index + 1)}
      className="rounded p-1 hover:bg-gray-100 disabled:opacity-30 dark:hover:bg-meta-4"
    >
      <FiChevronDown />
    </Button>
  </>
);

/**
 * How a composed product column writes the product: the tenant's own
 * sentence, with the facts as {tokens}.
 *
 * A text box rather than a list of parts, because a list cannot say what
 * goes BETWEEN them -- "Brand Product (Code)", "Code - Brand Product",
 * "(Code) - Brand Product" are three different papers from the same three
 * facts, and nobody can enumerate the fourth in advance. The buttons drop a
 * token in at the cursor so the names need not be remembered; the [ ]
 * rule is explained beside them, since it is the one thing that is not
 * obvious from looking.
 *
 * Stacked: a textarea, one line of the pattern per line of the cell.
 * One-line: a single box, the whole pattern on one line.
 */
const ComposedPattern: React.FC<{
  stacked: boolean;
  pattern: string;
  /** The facts the buttons offer -- the product's, or the paper's whole line catalogue. */
  tokens: { key: string; name: string }[];
  onChange: (pattern: string) => void;
  /** A colour per pattern line, for the web table only; left out where the paper offers none. */
  colors?: string[];
  onColors?: (colors: string[] | undefined) => void;
  /** Bold per pattern line: printed on every paper and shown on the web table. */
  bold?: boolean[];
  onBold?: (bold: boolean[] | undefined) => void;
}> = ({ stacked, pattern, tokens, onChange, colors, onColors, bold, onBold }) => {
  const boxRef = React.useRef<HTMLTextAreaElement & HTMLInputElement>(null);

  const insert = (token: string) => {
    const box = boxRef.current;
    const at = box?.selectionStart ?? pattern.length;
    const end = box?.selectionEnd ?? at;
    onChange(pattern.slice(0, at) + token + pattern.slice(end));
    // Back into the box, just after what was dropped in, so the next token
    // lands after it rather than at the start.
    requestAnimationFrame(() => {
      box?.focus();
      box?.setSelectionRange(at + token.length, at + token.length);
    });
  };

  const boxClass =
    `${FIELD_TEXTAREA} w-full px-1.5 py-0.5 font-mono text-xs`;

  return (
    <div className="flex w-full flex-col gap-1 pl-6">
      <span className="text-[0.65rem] uppercase tracking-wide text-slate-400">
        Format{stacked ? ' — each line prints under the one before' : ''}
      </span>
      {stacked ? (
        <Textarea
          ref={boxRef as any}
          value={pattern}
          rows={Math.min(7, Math.max(2, pattern.split('\n').length))}
          draggable={false}
          onChange={(event) => onChange(event.target.value)}
          className={boxClass}
        />
      ) : (
        <Input
          ref={boxRef as any}
          value={pattern.replace(/\n/g, ' ')}
          draggable={false}
          onChange={(event) => onChange(event.target.value)}
          className={boxClass}
        />
      )}
      <div className="flex flex-wrap items-center gap-1">
        {tokens.map((token) => (
          <Button
            key={token.key}
            type="button"
            draggable={false}
            title={`{${token.key}}`}
            onClick={() => insert(`{${token.key}}`)}
            className="rounded border border-[rgb(var(--c-border))] px-1.5 py-0.5 text-[0.65rem] hover:bg-gray-100 dark:hover:bg-meta-4"
          >
            {token.name}
          </Button>
        ))}
      </div>
      <span className="text-[0.65rem] text-slate-400">
        Anything in [ ] prints only when a token inside it has a value: [({'{code}'})] gives (A-17) or nothing.
      </span>
      {/* A colour and a bold tick per line of the box above, printed on the
          paper and painted on the web table (owner, 2026-12-29). */}
      {stacked && onColors && onBold ? (
        <LineStyleRows
          lines={pattern.split('\n').map((line) => ({ label: line, mono: true }))}
          colors={colors}
          bold={bold}
          onColors={onColors}
          onBold={onBold}
        />
      ) : null}
    </div>
  );
};

/**
 * A colour and a Bold switch per line of a cell, printed on the paper and
 * painted on the web table (owner, 2026-12-29). Index = line: a pattern line
 * of a written column, or a position in a multi-line list column. A line with
 * an empty label (a blank pattern line) offers nothing but keeps its index.
 */
const LineStyleRows: React.FC<{
  lines: { label: string; mono?: boolean }[];
  colors?: string[];
  bold?: boolean[];
  onColors: (colors: string[] | undefined) => void;
  onBold: (bold: boolean[] | undefined) => void;
  hint?: string;
}> = ({ lines, colors, bold, onColors, onBold, hint }) => (
  <div className="flex flex-col gap-1">
    <span className="text-[0.65rem] uppercase tracking-wide text-slate-400">
      Line colour and bold — on the paper and the web table
    </span>
    {lines.map(({ label, mono }, index) =>
      label.trim() ? (
        <div key={index} className="flex items-center gap-2">
          <span className={`min-w-0 flex-1 truncate text-[0.65rem] ${mono ? 'font-mono' : ''}`}>{label}</span>
          <Select
            value={colors?.[index] ?? ''}
            onChange={(event) => {
              const next = lines.map((_, at) => (at === index ? event.target.value : colors?.[at] ?? ''));
              onColors(next.some(Boolean) ? next : undefined);
            }}
            className={`${CONTROL} w-28!`}
          >
            <option value="">Default</option>
            {SCREEN_LINE_COLORS.map((color) => (
              <option key={color.key} value={color.key}>
                {color.name}
              </option>
            ))}
          </Select>
          {/* The theme's switch, as every other switch on this page. */}
          <ToggleSwitch
            label="Bold"
            checked={Boolean(bold?.[index])}
            onChange={(checked) => {
              const next = lines.map((_, at) => (at === index ? checked : Boolean(bold?.[at])));
              onBold(next.some(Boolean) ? next : undefined);
            }}
          />
        </div>
      ) : null,
    )}
    {hint ? <span className="text-[0.65rem] text-slate-400">{hint}</span> : null}
  </div>
);

/** A column whose cell is a list of lines with no pattern: Description (multi line), Qty (one per line) ... */
const isListLineField = (key: string) => !isComposedField(key) && (key.endsWith('_lines') || key === 'ss_flats');

const LIST_STYLE_LABELS = ['Line 1', 'Line 2', 'Line 3 and every line after'];

/* ------------------------------------------------------------------ */
/* Info / totals: a list of label:value fields                         */
/* ------------------------------------------------------------------ */

const ItemList: React.FC<{
  items: InfoItem[];
  onChange: (items: InfoItem[]) => void;
  /** Totals have nothing to leave off -- a zero total is still a total. */
  allowHideIfEmpty?: boolean;
  /**
   * ⚠️ TOTALS ONLY, and both of these are the same reason: the renderer draws a
   * rule over a figure, and resolves a line that waits on another line, in the
   * totals block and nowhere else. Offering either on an info line would be a
   * control that changes nothing on the paper.
   */
  allowTotalsControls?: boolean;
}> = ({ items, onChange, allowHideIfEmpty = true, allowTotalsControls = false }) => {
  const { handlers, rowClass } = useRowDrag();

  const move = (from: number, to: number) => onChange(reorder(items, from, to));
  const rowId = (index: number) => `item-${index}`;

  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((item, index) => (
        <li
          key={rowId(index)}
          {...handlers(rowId(index), (dragged, over) =>
            move(Number(dragged.split('-')[1]), Number(over.split('-')[1])),
          )}
          className={rowClass(rowId(index))}
        >
          <FiMenu className="shrink-0 text-slate-400" />

          <span
            className="w-28 shrink-0 truncate text-xs text-slate-500 dark:text-slate-400"
            title={fieldName(item.field)}
          >
            {fieldName(item.field)}
          </span>

          {/* ⚠️ A rule is not a figure. It has no label to rename and nothing
              that can be empty, so the only things left to say about it are how
              it is drawn and how much paper it stands clear of.

              The handle, the move buttons and the bin are the row's own, which
              is the whole reason a rule is a row: it can be dragged to any
              position among the totals, and it stays there. */}
          {item.field === RULE_FIELD ? (
            <div className="flex flex-1 flex-wrap items-end gap-2">
              <div className="w-28 shrink-0">
                <span className={SUB_LABEL}>Line</span>
                <Select
                  value={item.ruleStyle ?? 'solid'}
                  draggable={false}
                  onChange={(event) => {
                    const next = items.slice();
                    next[index] = {
                      ...item,
                      ruleStyle: event.target.value as 'solid' | 'dashed',
                    };
                    onChange(next);
                  }}
                  className={CONTROL}
                >
                  <option value="solid">Solid</option>
                  <option value="dashed">Dashed</option>
                </Select>
              </div>

              {/* Pixels rather than millimetres, unlike a Blank Space: this gap
                  is between two lines of text and has to keep its proportion as
                  the paper's text size changes, not stay a fixed distance on the
                  sheet. */}
              <div className="w-24 shrink-0">
                <NumberBox
                  label="Space above"
                  value={item.ruleSpaceAbove ?? RULE_SPACE}
                  min={0}
                  max={60}
                  onChange={(ruleSpaceAbove) => {
                    const next = items.slice();
                    next[index] = { ...item, ruleSpaceAbove };
                    onChange(next);
                  }}
                />
              </div>

              <div className="w-24 shrink-0">
                <NumberBox
                  label="Space below"
                  value={item.ruleSpaceBelow ?? RULE_SPACE}
                  min={0}
                  max={60}
                  onChange={(ruleSpaceBelow) => {
                    const next = items.slice();
                    next[index] = { ...item, ruleSpaceBelow };
                    onChange(next);
                  }}
                />
              </div>
            </div>
          ) : (
            <>
              {/* The label is the whole point of the designer: what this tenant's
                  paper calls the field, in whatever language they print in. */}
              <Input
                value={item.label ?? ''}
                draggable={false}
                // A blank line has no name of its own to fall back on -- naming it
                // is the entire reason it was added -- so it asks rather than
                // offering the catalogue's word for "a line to write on".
                placeholder={item.field === 'blank' ? 'Type the label…' : fieldName(item.field)}
                onChange={(event) => {
                  const next = items.slice();
                  next[index] = { ...item, label: event.target.value };
                  onChange(next);
                }}
                className={fieldClass(undefined, 'min-w-0 flex-1 text-sm')}
              />

              {allowHideIfEmpty ? (
                <Button
                  type="button"
                  draggable={false}
                  title={
                    item.hideIfEmpty
                      ? 'Hidden when the voucher has nothing for it'
                      : 'Always printed, blank if empty'
                  }
                  onClick={() => {
                    const next = items.slice();
                    next[index] = { ...item, hideIfEmpty: !item.hideIfEmpty };
                    onChange(next);
                  }}
                  className="rounded p-1 hover:bg-gray-100 dark:hover:bg-meta-4"
                >
                  {item.hideIfEmpty ? <FiEyeOff /> : <FiEye />}
                </Button>
              ) : null}

              {/* ⚠️ THE LINE OVER A SUM IS THE TENANT'S, not the paper's. It used
                  to be baked into the default layout, so a tenant who wanted the
                  net ruled off but not the balance had no way to say so -- and
                  one who wanted the whole footer unruled had to give up the
                  defaults to get it. The same three knobs as a standalone Line,
                  because it is drawn by the same code. */}
              {allowTotalsControls ? (
                <>
                  {/* ⚠️ THE CONDITION IS THE TENANT'S TOO, and it is per line,
                      which is what makes it usable by a branch that wants the
                      pairing and harmless to the one that does not: a paper
                      with nothing set here behaves exactly as it did before
                      this control existed. "Always" is the shipped answer. */}
                  <div className="w-36 shrink-0">
                    <span className={SUB_LABEL}>Print only when</span>
                    <Select
                      value={item.hideUnlessShown ?? ''}
                      draggable={false}
                      onChange={(event) => {
                        const next = items.slice();
                        const changed = { ...item };
                        // Cleared rather than set to '', so a layout saved after
                        // a change of mind carries no condition at all -- see
                        // InfoItem.hideUnlessShown.
                        if (event.target.value) changed.hideUnlessShown = event.target.value;
                        else delete changed.hideUnlessShown;
                        next[index] = changed;
                        onChange(next);
                      }}
                      className={CONTROL}
                    >
                      <option value="">Always</option>
                      {/* The other lines of THIS band, by the words the paper
                          prints -- the tenant is choosing a line they can see,
                          not a field name. A rule is not offered: it can never
                          be hidden, so a condition on it would be a no-op. */}
                      {items.map((other, at) =>
                        at === index || other.field === RULE_FIELD ? null : (
                          <option key={at} value={other.field}>
                            {other.label?.trim() || fieldName(other.field)} prints
                          </option>
                        ),
                      )}
                    </Select>
                  </div>

                  <Button
                    type="button"
                    draggable={false}
                    title={
                      item.ruleAbove
                        ? 'A line above this figure — click to take it off'
                        : 'Draw a line above this figure'
                    }
                    onClick={() => {
                      const next = items.slice();
                      next[index] = { ...item, ruleAbove: !item.ruleAbove };
                      onChange(next);
                    }}
                    className={
                      'rounded p-1 ' +
                      (item.ruleAbove
                        ? 'bg-gray-100 text-primary dark:bg-meta-4'
                        : 'hover:bg-gray-100 dark:hover:bg-meta-4')
                    }
                  >
                    <FiMinus />
                  </Button>

                  {item.ruleAbove ? (
                    <div className="flex flex-wrap items-end gap-2">
                      <div className="w-24 shrink-0">
                        <span className={SUB_LABEL}>Line</span>
                        <Select
                          value={item.ruleStyle ?? 'solid'}
                          draggable={false}
                          onChange={(event) => {
                            const next = items.slice();
                            next[index] = {
                              ...item,
                              ruleStyle: event.target.value as 'solid' | 'dashed',
                            };
                            onChange(next);
                          }}
                          className={CONTROL}
                        >
                          <option value="solid">Solid</option>
                          <option value="dashed">Dashed</option>
                        </Select>
                      </div>

                      {/* ⚠️ Defaults of nought, unlike a standalone Line's six:
                          the rule over a figure was drawn flush against it until
                          now, and a paper saved before this control existed
                          carries no margins. Six pixels there would move every
                          such paper's net line the moment it was opened. */}
                      <div className="w-24 shrink-0">
                        <NumberBox
                          label="Space above"
                          value={item.ruleSpaceAbove ?? 0}
                          min={0}
                          max={60}
                          onChange={(ruleSpaceAbove) => {
                            const next = items.slice();
                            next[index] = { ...item, ruleSpaceAbove };
                            onChange(next);
                          }}
                        />
                      </div>

                      <div className="w-24 shrink-0">
                        <NumberBox
                          label="Space below"
                          value={item.ruleSpaceBelow ?? 0}
                          min={0}
                          max={60}
                          onChange={(ruleSpaceBelow) => {
                            const next = items.slice();
                            next[index] = { ...item, ruleSpaceBelow };
                            onChange(next);
                          }}
                        />
                      </div>
                    </div>
                  ) : null}
                </>
              ) : null}
            </>
          )}

          <MoveButtons index={index} count={items.length} onMove={move} />

          <Button
            type="button"
            draggable={false}
            title="Remove from the paper"
            onClick={() => onChange(items.filter((_, at) => at !== index))}
            className="rounded p-1 text-danger hover:bg-gray-100 dark:hover:bg-meta-4"
          >
            <FiTrash2 />
          </Button>
        </li>
      ))}

      {!items.length ? (
        <li className="rounded-sm border border-dashed border-[rgb(var(--c-border))] p-3 text-center text-xs text-slate-500 dark:text-slate-400">
          Nothing here yet — add a field below.
        </li>
      ) : null}
    </ul>
  );
};

export const InfoBandEditor: React.FC<{
  band: InfoBand;
  onChange: (band: InfoBand) => void;
}> = ({ band, onChange }) => (
  <div className="flex flex-col gap-3">
    <div className="grid grid-cols-2 gap-2">
      <div>
        <span className={SUB_LABEL}>Arrangement</span>
        <Select
          value={band.layout}
          onChange={(event) =>
            onChange({ ...band, layout: event.target.value as 'rows' | 'inline' })
          }
          className={CONTROL}
        >
          <option value="rows">One field per line</option>
          <option value="inline">All on one line</option>
        </Select>
      </div>

      {band.layout === 'rows' ? (
        <NumberBox
          label="Columns"
          value={band.columns}
          min={1}
          max={3}
          onChange={(value) => onChange({ ...band, columns: value as 1 | 2 | 3 })}
        />
      ) : (
        <div />
      )}
    </div>

    {band.layout === 'rows' ? (
      <>
        {/* The control that makes a set of lines read as a pad rather than as
            a paragraph: one width for every label, so every value starts on the
            same vertical line. */}
        <NumberBox
          label="Label column width"
          value={band.labelWidth}
          min={2}
          max={30}
          step={0.5}
          hint="Roughly how many characters wide. Raise it until the longest label fits on one line — every value then starts at the same place."
          onChange={(labelWidth) => onChange({ ...band, labelWidth })}
        />

        <div className="grid grid-cols-2 gap-2">
          {/* The depth of a row and the space between rows are two different
              things and are asked for separately: a tall row with no gap is a
              ruled table, a short row with a gap is a list of boxes. */}
          <NumberBox
            label="Row height (mm)"
            value={band.rowPadding}
            min={0}
            max={20}
            step={0.5}
            hint="Air above and below the text. Raise it to write in by hand."
            onChange={(rowPadding) => onChange({ ...band, rowPadding })}
          />
          <NumberBox
            label="Gap between rows (mm)"
            value={band.rowGap}
            min={0}
            max={20}
            step={0.5}
            hint="0 keeps boxed rows joined as one ruled block."
            onChange={(rowGap) => onChange({ ...band, rowGap })}
          />
        </div>

        <CheckRow
          checked={band.boxed}
          onChange={(boxed) => onChange({ ...band, boxed })}
          label="Draw a box around each line"
          hint="The look of a printed order pad."
        />
      </>
    ) : null}

    <ItemList items={band.items} onChange={(items) => onChange({ ...band, items })} />

    <FieldPicker
      // ⚠️ No lines here. This block prints every row as a label and a figure,
      // and a rule has neither -- it would come out as the word "Line" followed
      // by nothing. The totals block is where a rule can be drawn.
      excludeGroups={['rule']}
      onPick={(field) =>
        onChange({
          ...band,
          items: [
            ...band.items,
            field === 'blank'
              ? // A hand-written line is empty by definition. Left to hide when
                // empty it would never appear at all, and its label starts blank
                // because "Blank line" is the catalogue's word for it, not the
                // word the pad should carry.
                { field, label: '', hideIfEmpty: false }
              : { field, hideIfEmpty: true },
          ],
        })
      }
    />
  </div>
);

export const TotalsBandEditor: React.FC<{
  band: TotalsBand;
  onChange: (band: TotalsBand) => void;
}> = ({ band, onChange }) => (
  <div className="flex flex-col gap-3">
    <div className="grid grid-cols-2 gap-2">
      <AlignPicker
        value={band.align}
        onChange={(value) => onChange({ ...band, align: value })}
        label="Where the totals sit"
      />

      <div>
        <span className={SUB_LABEL}>Arrangement</span>
        {/* ⚠️ A column of figures is read DOWNWARDS, each against the one above
            it, which is what a bill wants. One line is for a sheet where the
            totals are a footnote to the table and the paper is short -- an
            order that already runs to a second page for six deliveries. */}
        <Select
          value={band.layout}
          onChange={(event) =>
            onChange({ ...band, layout: event.target.value as "rows" | "inline" | "boxes" })
          }
          className={CONTROL}
        >
          <option value="rows">One total per line</option>
          <option value="inline">All on one line</option>
          <option value="boxes">Boxes side by side</option>
        </Select>
      </div>
    </div>
    <ItemList
      items={band.items}
      allowHideIfEmpty={false}
      allowTotalsControls
      onChange={(items) => onChange({ ...band, items })}
    />
    <FieldPicker onPick={(field) => onChange({ ...band, items: [...band.items, { field }] })} />
  </div>
);

/* ------------------------------------------------------------------ */
/* Table                                                               */
/* ------------------------------------------------------------------ */

export const TableBandEditor: React.FC<{
  band: TableBand;
  onChange: (band: TableBand) => void;
}> = ({ band, onChange }) => {
  // Which paper is being laid out, for the sub-line picker below: a bill's
  // second line may only offer a bill's fields.
  const docType = useDocType();
  const { t } = useTranslation('common');
  const { handlers, rowClass } = useRowDrag();
  // ⚠️ The two tables of a Unit Fittings paper are designed separately. The
  // list below edits BOTH: whichever side is chosen here is the array the
  // column controls write to. The default side is the band's own `columns`
  // (which the rest of the app reads); the change side is `splitColumns`.
  const [tableSide, setTableSide] = React.useState<'defaults' | 'changes'>('defaults');
  const designingChanges = Boolean(band.splitSides) && tableSide === 'changes';
  // An older layout with one shared set is split into two on its first edit.
  const firstColumns =
    band.splitSides && !band.splitColumns ? unitFittingsColumns(band.columns, 'defaults') : band.columns;
  const secondColumns = band.splitColumns ?? unitFittingsColumns(band.columns, 'changes');
  const columns = designingChanges ? secondColumns : firstColumns;
  const setColumns = (next: TableColumn[]) =>
    onChange(
      !band.splitSides
        ? { ...band, columns: next }
        : designingChanges
          ? { ...band, columns: firstColumns, splitColumns: next }
          : { ...band, columns: next, splitColumns: secondColumns },
    );

  const move = (from: number, to: number) => setColumns(reorder(columns, from, to));
  const rowId = (index: number) => `col-${index}`;
  // One column open at a time: its second-line settings show, the rest stay
  // one tidy line each (owner, 6 Dec 2026).
  const [openColumn, setOpenColumn] = React.useState<number | null>(null);

  const update = (index: number, patch: Partial<TableColumn>) => {
    const next = columns.slice();
    next[index] = { ...next[index], ...patch };
    setColumns(next);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        <CheckRow
          checked={band.bordered}
          onChange={(bordered) => onChange({ ...band, bordered })}
          label={IS_ORDER_DOC(docType) ? 'Draw a border around it' : 'Ruled table'}
        />
        <CheckRow
          checked={band.repeatHeader}
          onChange={(repeatHeader) => onChange({ ...band, repeatHeader })}
          label="Headings on every page"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        {/* ⚠️ It foots the columns the paper knows a total for, and only those.
            A rate column has none and stays blank; a running balance is taken
            from what was charged less what was taken rather than by adding the
            column up, which would count every earlier delivery again. */}
        <CheckRow
          checked={band.totalRow}
          onChange={(totalRow) => onChange({ ...band, totalRow })}
          label="Total row at the foot"
        />

        {band.totalRow ? (
          <div>
            <span className={SUB_LABEL}>What it is called</span>
            <Input
              value={band.totalRowLabel}
              onChange={(event) => onChange({ ...band, totalRowLabel: event.target.value })}
              placeholder="Grand Total"
              className={CONTROL}
            />
          </div>
        ) : null}
      </div>

      {docType === 'unit_fittings' ? (
        <div className="rounded border border-[rgb(var(--c-border))] p-2">
          <CheckRow
            checked={Boolean(band.splitSides)}
            onChange={(splitSides) =>
              onChange(
                splitSides
                  ? {
                      ...band,
                      splitSides,
                      columns: unitFittingsColumns(band.columns, 'defaults'),
                      splitColumns: unitFittingsColumns(band.columns, 'changes'),
                    }
                  : {
                      // Back to one table: the second table's columns join the first.
                      ...band,
                      splitSides,
                      columns: [
                        ...firstColumns,
                        ...secondColumns.filter((c) => !firstColumns.some((f) => f.field === c.field)),
                      ],
                      splitColumns: undefined,
                    },
              )
            }
            label={t('uiLabel.Two tables, all defaults then only the changes')}
            hint={t('uiLabel.First table lists every default line, second only what the buyer changed; each has its own columns, pick a table below to design it')}
          />
          {band.splitSides ? (
            <div className="mt-2 grid grid-cols-1 gap-2">
              <div>
                <span className={SUB_LABEL}>{t('uiLabel.First table heading')}</span>
                <Input
                  value={band.splitFirstTitle ?? ''}
                  placeholder="Fittings included with the unit"
                  onChange={(event) => onChange({ ...band, splitFirstTitle: event.target.value })}
                  className={CONTROL}
                />
              </div>
              <div>
                <span className={SUB_LABEL}>{t('uiLabel.Second table heading')}</span>
                <Input
                  value={band.splitSecondTitle ?? ''}
                  placeholder="Changes requested by the buyer"
                  onChange={(event) => onChange({ ...band, splitSecondTitle: event.target.value })}
                  className={CONTROL}
                />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <NumberBox
        label="Blank lines after the last item"
        value={band.fillerRows}
        min={0}
        max={30}
        hint="Fills out a short challan so nothing can be written in afterwards."
        onChange={(fillerRows) => onChange({ ...band, fillerRows })}
      />

      {band.splitSides ? (
        <div>
          <span className={SUB_LABEL}>{t('uiLabel.Which table these columns design')}</span>
          <Select
            value={tableSide}
            onChange={(event) => setTableSide(event.target.value as 'defaults' | 'changes')}
            className={CONTROL}
          >
            <option value="defaults">{band.splitFirstTitle || 'Fittings included with the unit'}</option>
            <option value="changes">{band.splitSecondTitle || 'Changes requested by the buyer'}</option>
          </Select>
        </div>
      ) : null}

      <ul className="flex flex-col gap-1.5">
        {columns.map((column, index) => (
          <li
            key={rowId(index)}
            {...handlers(rowId(index), (dragged, over) =>
              move(Number(dragged.split('-')[1]), Number(over.split('-')[1])),
            )}
            className={rowClass(rowId(index)) + ' flex-wrap'}
          >
            <FiMenu className="shrink-0 text-slate-400" />

            <span
              className="w-20 shrink-0 truncate text-xs text-slate-500 dark:text-slate-400"
              title={fieldName(column.field)}
            >
              {fieldName(column.field)}
            </span>

            <Input
              value={column.label ?? ''}
              draggable={false}
              placeholder={fieldName(column.field)}
              onChange={(event) => update(index, { label: event.target.value })}
              className={fieldClass(undefined, 'min-w-20 flex-1 text-sm')}
            />

            {/* Widths are shares, not millimetres. They need not add up: the
                renderer scales whatever is here to fill the paper, so pulling
                a column out never leaves a gap down the side of the table. */}
            <Input
              type="number"
              min={3}
              max={100}
              value={column.width ?? 10}
              draggable={false}
              title={t('uiLabel.Width share')}
              onChange={(event) => update(index, { width: Number(event.target.value) })}
              className={fieldClass(undefined, 'w-14 shrink-0 text-sm')}
            />

            <Select
              value={column.align ?? (isNumericField(column.field) ? 'right' : 'left')}
              draggable={false}
              onChange={(event) => update(index, { align: event.target.value as Align })}
              className={fieldClass(undefined, 'w-24 shrink-0 px-2! text-sm')}
            >
              {ALIGN_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {t(`uiLabel.${option.name}`)}
                </option>
              ))}
            </Select>


            <MoveButtons index={index} count={columns.length} onMove={move} />

            <Button
              type="button"
              draggable={false}
              title={t('uiLabel.Remove this column')}
              onClick={() => setColumns(columns.filter((_, at) => at !== index))}
              className="rounded p-1 text-danger hover:bg-gray-100 dark:hover:bg-meta-4"
            >
              <FiTrash2 />
            </Button>

            <Button
              type="button"
              draggable={false}
              title={openColumn === index ? t('uiLabel.Fewer settings') : t('uiLabel.More settings')}
              onClick={() => setOpenColumn(openColumn === index ? null : index)}
              className="rounded p-1 text-slate-500 hover:bg-gray-100 dark:hover:bg-meta-4"
            >
              <FiSliders className={openColumn === index ? 'text-primary' : ''} />
            </Button>

            {openColumn === index ? (
            <>
            <div className="flex w-full items-center gap-2 pl-6">
              <span className="shrink-0 text-[0.65rem] uppercase tracking-wide text-slate-400">
                {t('uiLabel.Vertical align')}
              </span>
            {/* Where this column sits in a row taller than it is -- the
                counterpart of the control beside it, and only visible on a
                paper whose rows are of different heights. */}
            <Select
              value={column.valign ?? ''}
              draggable={false}
              title={t('uiLabel.Vertical align')}
              onChange={(event) =>
                update(index, { valign: (event.target.value || undefined) as Valign })
              }
              className={fieldClass(undefined, 'w-28 shrink-0 text-sm')}
            >
              {VALIGN_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {t(`uiLabel.${option.name}`)}
                </option>
              ))}
            </Select>
            </div>

            {/* ⚠️ A SECOND LINE IN THE SAME CELL, not another column.
                A hotel bill wants the room on one line and what the room offers
                beneath it -- one thing said in two registers. Given a column of
                its own, the sentence would sit beside the price and pull the
                table apart.

                On its own row of the editor because it is the odd one out: the
                controls above describe the column, this describes what goes
                under it. */}
            <div className="flex w-full items-center gap-2 pl-6">
              <span className="shrink-0 text-[0.65rem] uppercase tracking-wide text-slate-400">
                {t('uiLabel.Under it')}
              </span>

              {/* One line per chosen field, in order; the last box adds another. Saved as
                  "card_no,designation" -- a column saved with one field reads as before. */}
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                {[...(column.subField ? column.subField.split(',') : []), ''].map((key, lineIndex, all) => (
                  <Select
                    key={lineIndex}
                    value={key}
                    draggable={false}
                    onChange={(event) => {
                      const keys = all.slice(0, -1);
                      if (event.target.value) keys[lineIndex] = event.target.value;
                      else keys.splice(lineIndex, 1);
                      update(index, { subField: keys.filter(Boolean).join(',') || undefined });
                    }}
                    className={fieldClass(undefined, 'min-w-0 flex-1 text-sm')}
                  >
                    <option value="">{lineIndex === all.length - 1 ? t('uiLabel.Add a line') : t('uiLabel.Nothing')}</option>
                    {lineFieldsFor(docType)
                      .filter((entry) => entry.key !== column.field)
                      .map((entry) => (
                        <option key={entry.key} value={entry.key}>
                          {entry.name}
                        </option>
                      ))}
                  </Select>
                ))}
              </div>

              {column.subField ? (
                <CheckRow
                  checked={column.subInBrackets === true}
                  onChange={(subInBrackets) => update(index, { subInBrackets })}
                  label={t('uiLabel.In brackets')}
                />
              ) : null}
            </div>

            {/* A heading shared by neighbouring columns, and a heading turned
                on its side for a narrow figure column. */}
            <div className="flex w-full flex-wrap items-center gap-2 pl-6">
              <span className="shrink-0 text-[0.65rem] uppercase tracking-wide text-slate-400">
                {t('uiLabel.Group heading')}
              </span>
              <Input
                value={column.group ?? ''}
                draggable={false}
                placeholder={t('adminUi.printDesigner.groupHeadingExample')}
                onChange={(event) => update(index, { group: event.target.value || undefined })}
                className={fieldClass(undefined, 'min-w-32 flex-1 text-sm')}
              />
              <CheckRow
                checked={column.vertical === true}
                onChange={(vertical) => update(index, { vertical: vertical || undefined })}
                label={t('uiLabel.Vertical heading')}
              />
              <CheckRow
                checked={column.verticalText === true}
                onChange={(verticalText) => update(index, { verticalText: verticalText || undefined })}
                label={t('uiLabel.Vertical text')}
              />
            </div>

            {/* HOW a composed column writes its cell. Blank reads as this
                paper's own default -- see composedPattern() -- so the box shows
                that rather than standing empty; a one-line column shows it on
                one line. */}
            {isComposedField(column.field) ? (
              <ComposedPattern
                // Everything but the flat product column takes the textarea: a
                // line break in it is what makes the cell a stack.
                stacked={column.field !== 'product_flat'}
                pattern={composedPattern(column)}
                tokens={
                  column.field === 'description_format'
                    ? DESCRIPTION_TOKENS
                    : column.field === 'product_details_format'
                      ? LEDGER_PRODUCT_TOKENS
                      : column.field === 'own_format'
                        ? lineFieldsFor(docType).filter((entry) => entry.key !== 'sl' && !isComposedField(entry.key))
                        : PRODUCT_TOKENS
                }
                onChange={(pattern) => update(index, { pattern })}
                colors={column.lineColors}
                onColors={(lineColors) => update(index, { lineColors })}
                bold={column.lineBold}
                onBold={(lineBold) => update(index, { lineBold })}
              />
            ) : null}
            {isListLineField(column.field) ? (
              <div className="w-full pl-6">
                <LineStyleRows
                  lines={LIST_STYLE_LABELS.map((label) => ({ label }))}
                  colors={column.lineColors}
                  bold={column.lineBold}
                  onColors={(lineColors) => update(index, { lineColors })}
                  onBold={(lineBold) => update(index, { lineBold })}
                  hint="By position: a blank line is not printed, so the lines below it move up."
                />
              </div>
            ) : null}
            </>
            ) : null}
          </li>
        ))}
      </ul>

      <FieldPicker
        source="line"
        label="Add a column"
        onPick={(field) =>
          setColumns([
            ...columns,
            {
              field,
              width: 15,
              align: isNumericField(field) ? 'right' : 'left',
              ...(field === 'own_format' && OWN_FORMAT_DEFAULTS[docType] ? { pattern: OWN_FORMAT_DEFAULTS[docType] } : {}),
            },
          ])
        }
      />
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* The small ones                                                      */
/* ------------------------------------------------------------------ */

export const TitleBandEditor: React.FC<{
  band: TitleBand;
  onChange: (band: TitleBand) => void;
}> = ({ band, onChange }) => (
  <div className="flex flex-col gap-3">
    <div>
      <span className={SUB_LABEL}>What the paper is called</span>
      <Input
        value={band.text}
        placeholder="Delivery Challan"
        onChange={(event) => onChange({ ...band, text: event.target.value })}
        className={CONTROL}
      />
    </div>

    <div className="grid grid-cols-2 gap-2">
      <AlignPicker value={band.align} onChange={(align) => onChange({ ...band, align })} />
      <NumberBox
        label="Size"
        value={band.scale}
        min={0.8}
        max={3}
        step={0.1}
        hint="Times the document's own size."
        onChange={(scale) => onChange({ ...band, scale })}
      />
    </div>

    <CheckRow
      checked={band.underline}
      onChange={(underline) => onChange({ ...band, underline })}
      label="Underline it"
    />
  </div>
);

/**
 * The gap control.
 *
 * Millimetres, and said so on the label, because this is a distance on paper
 * and the tenant setting it is holding a ruler against a printed pad. Stating
 * it in pixels would be asking somebody to convert, and stating it in lines
 * would move the gap every time the text size changed.
 */
export const SpacerBandEditor: React.FC<{
  band: SpacerBand;
  onChange: (band: SpacerBand) => void;
}> = ({ band, onChange }) => (
  <div className="flex flex-col gap-3">
    <NumberBox
      label="Height (mm)"
      value={band.height}
      min={0}
      max={200}
      step={1}
      hint="25 mm is about an inch. A4 is 297 mm tall."
      onChange={(height) => onChange({ ...band, height })}
    />

    {/* The three sizes people actually reach for, so the common case is a
        click rather than a number typed into a box. */}
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-slate-500 dark:text-slate-400">Quick:</span>
      {[5, 10, 25, 50].map((mm) => (
        <Button
          key={mm}
          type="button"
          onClick={() => onChange({ ...band, height: mm })}
          className={
            'rounded-sm border px-2 py-0.5 text-xs ' +
            (band.height === mm
              ? 'border-primary bg-gray-100 dark:bg-meta-4'
              : 'border-[rgb(var(--c-border))] hover:bg-gray-100 dark:hover:bg-meta-4')
          }
        >
          {mm} mm
        </Button>
      ))}
    </div>

    <CheckRow
      checked={band.rule}
      onChange={(rule) => onChange({ ...band, rule })}
      label="Draw a dashed line across it"
      hint="For a fold line or a tear-off, rather than plain blank paper."
    />

    <p className="border-t border-[rgb(var(--c-border))] pt-3 text-xs leading-snug text-slate-500 dark:text-slate-400">
      Drag this above or below any part to push it up or down the page. Add as
      many as you need — one above and one below gives a part clear space on
      both sides.
    </p>
  </div>
);

export const NotesBandEditor: React.FC<{
  band: NotesBand;
  onChange: (band: NotesBand) => void;
}> = ({ band, onChange }) => (
  <div className="flex flex-col gap-3">
    <div>
      <span className={SUB_LABEL}>Terms printed at the foot</span>
      <Textarea
        rows={4}
        value={band.text}
        placeholder="Any shortage must be reported before the vehicle leaves…"
        onChange={(event) => onChange({ ...band, text: event.target.value })}
        className={CONTROL}
      />
    </div>
    <div className="grid grid-cols-2 gap-2">
      <AlignPicker value={band.align} onChange={(align) => onChange({ ...band, align })} />
      <div className="self-end">
        <CheckRow
          checked={band.boxed}
          onChange={(boxed) => onChange({ ...band, boxed })}
          label="Box it"
        />
      </div>
    </div>
  </div>
);

/**
 * Installment Details and Order Items alike: a second table whose columns are
 * fixed to its own fields -- reorder, resize, realign, rename; never add.
 */
export const InstallmentBandEditor = <B extends InstallmentBand | OrderItemsBand>({
  band,
  onChange,
}: {
  band: B;
  onChange: (band: B) => void;
}) => {
  const { t } = useTranslation('common');
  const { handlers, rowClass } = useRowDrag();
  const move = (from: number, to: number) =>
    onChange({ ...band, columns: reorder(band.columns, from, to) });
  const rowId = (index: number) => `inst-col-${index}`;
  const [openColumn, setOpenColumn] = React.useState<number | null>(null);

  const update = (index: number, patch: Partial<TableColumn>) => {
    const next = band.columns.slice();
    next[index] = { ...next[index], ...patch };
    onChange({ ...band, columns: next });
  };

  return (
    <div className="flex flex-col gap-3">
      <div>
        <span className={SUB_LABEL}>Title</span>
        <Input
          value={band.title}
          placeholder={band.type === 'order_items' ? 'Order and delivery by product' : 'Installment Details'}
          onChange={(event) => onChange({ ...band, title: event.target.value })}
          className={CONTROL}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="self-end">
          <CheckRow
            checked={band.bordered}
            onChange={(bordered) => onChange({ ...band, bordered })}
            label="Draw a border around it"
          />
        </div>
        <NumberBox
          label="Box width (% of the page)"
          value={band.width}
          min={10}
          max={100}
          step={5}
          hint="100 runs edge to edge; less leaves the rest of the row blank."
          onChange={(width) => onChange({ ...band, width })}
        />
        {band.type === 'order_items' ? (
          <CheckRow
            checked={band.totalRow}
            onChange={(totalRow) => onChange({ ...band, totalRow })}
            label="Total row under the products"
          />
        ) : null}
      </div>

      <div>
        <span className={SUB_LABEL}>Columns</span>
        {/* Reorder, resize, realign -- but neither add nor remove: the three
            rows below are always Sl / Due Date / Amount, because that is
            what a row of the sale's own installment plan has to say. Drag
            (or the arrows) to put any of the three first. */}
        <ul className="flex flex-col gap-1.5">
          {band.columns.map((column, index) => (
            <li
              key={rowId(index)}
              {...handlers(rowId(index), (dragged, over) =>
                move(Number(dragged.split('-').pop()), Number(over.split('-').pop())),
              )}
              className={rowClass(rowId(index)) + ' flex-wrap'}
            >
              <FiMenu className="shrink-0 text-slate-400" />

              <span
                className="w-20 shrink-0 truncate text-xs text-slate-500 dark:text-slate-400"
                title={fieldName(column.field)}
              >
                {fieldName(column.field)}
              </span>

              <Input
                value={column.label ?? ''}
                draggable={false}
                placeholder={fieldName(column.field)}
                onChange={(event) => update(index, { label: event.target.value })}
                className={fieldClass(undefined, 'min-w-0 flex-1 text-sm')}
              />

              {/* Same share-based width TableBand's columns use -- need not
                  add to 100, the renderer scales whatever is here. */}
              <Input
                type="number"
                min={3}
                max={100}
                value={column.width ?? 10}
                draggable={false}
                title="Width share"
                onChange={(event) => update(index, { width: Number(event.target.value) })}
                className={fieldClass(undefined, 'w-16 shrink-0 text-sm')}
              />

              <Select
                value={column.align ?? (isNumericField(column.field) ? 'right' : 'left')}
                draggable={false}
                onChange={(event) => update(index, { align: event.target.value as Align })}
                className={fieldClass(undefined, 'w-24 shrink-0 text-sm')}
              >
                {ALIGN_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </Select>

              <MoveButtons index={index} count={band.columns.length} onMove={move} />
              {band.type === 'order_items' ? (
                <>
                  <Button
                    type="button"
                    draggable={false}
                    disabled={band.columns.length <= 1}
                    title={t('uiLabel.Remove this column')}
                    onClick={() =>
                      onChange({ ...band, columns: band.columns.filter((_, at) => at !== index) })
                    }
                    className="rounded p-1 text-danger hover:bg-gray-100 disabled:opacity-30 dark:hover:bg-meta-4"
                  >
                    <FiTrash2 />
                  </Button>
                  <Button
                    type="button"
                    draggable={false}
                    title={openColumn === index ? t('uiLabel.Fewer settings') : t('uiLabel.More settings')}
                    onClick={() => setOpenColumn(openColumn === index ? null : index)}
                    className="rounded p-1 text-slate-500 hover:bg-gray-100 dark:hover:bg-meta-4"
                  >
                    <FiSliders className={openColumn === index ? 'text-primary' : ''} />
                  </Button>
                  {openColumn === index ? (
                    <div className="flex w-full items-center gap-2 pl-6">
                      <span className="shrink-0 text-[0.65rem] uppercase tracking-wide text-slate-400">
                        {t('uiLabel.Group heading')}
                      </span>
                      <Input
                        value={column.group ?? ''}
                        draggable={false}
                        placeholder={t('adminUi.printDesigner.groupHeadingExample')}
                        onChange={(event) => update(index, { group: event.target.value || undefined })}
                        className={fieldClass(undefined, 'min-w-32 flex-1 text-sm')}
                      />
                    </div>
                  ) : null}
                </>
              ) : null}
            </li>
          ))}
        </ul>
        {band.type === 'order_items' &&
        band.columns.length < DEFAULT_ORDER_ITEM_COLUMNS.length ? (
          <Select
            value=""
            onChange={(event) => {
              const column = DEFAULT_ORDER_ITEM_COLUMNS.find((c) => c.field === event.target.value);
              if (column) onChange({ ...band, columns: [...band.columns, { ...column }] });
            }}
            className={fieldClass(undefined, 'mt-1.5 w-full text-sm')}
          >
            <option value="">+ {t('uiLabel.Add a column')}</option>
            {DEFAULT_ORDER_ITEM_COLUMNS.filter(
              (c) => !band.columns.some((have) => have.field === c.field),
            ).map((c) => (
              <option key={c.field} value={c.field}>
                {fieldName(c.field)}
              </option>
            ))}
          </Select>
        ) : null}
      </div>

      <p className="text-xs leading-snug text-slate-500 dark:text-slate-400">
        {band.type === 'order_items'
          ? 'Each product on the order with what has been delivered of it. Printed on the first page only.'
          : 'The table only appears on a sale that actually has an installment plan, and only on the last page, beside the totals.'}
      </p>
    </div>
  );
};

export const SignatureBandEditor: React.FC<{
  band: SignatureBand;
  onChange: (band: SignatureBand) => void;
}> = ({ band, onChange }) => {
  const docType = React.useContext(DocTypeContext);
  const { handlers, rowClass } = useRowDrag();
  // Totals are filtered out below: a signature line names who signs, and no
  // paper is signed by its own total.
  const signatureFields = fieldsFor(docType);
  const move = (from: number, to: number) =>
    onChange({ ...band, items: reorder(band.items, from, to) });
  const rowId = (index: number) => `sign-${index}`;

  return (
    <div className="flex flex-col gap-3">
      <NumberBox
        label="Room above the rules (px)"
        value={band.space}
        min={0}
        max={200}
        step={5}
        hint="Enough space for somebody to actually sign."
        onChange={(space) => onChange({ ...band, space })}
      />

      <ul className="flex flex-col gap-1.5">
        {band.items.map((item, index) => (
          <li
            key={rowId(index)}
            {...handlers(rowId(index), (dragged, over) =>
              move(Number(dragged.split('-')[1]), Number(over.split('-')[1])),
            )}
            className={rowClass(rowId(index))}
          >
            <FiMenu className="shrink-0 text-slate-400" />

            <Input
              value={item.label}
              draggable={false}
              placeholder="Received By"
              onChange={(event) => {
                const next = band.items.slice();
                next[index] = { ...item, label: event.target.value };
                onChange({ ...band, items: next });
              }}
              className={fieldClass(undefined, 'min-w-0 flex-1 text-sm')}
            />

            {/* A name printed above the rule -- the seller's, usually. Left
                empty the rule stands alone, which is right for a signature
                the paper is collecting rather than stating. */}
            <Select
              value={item.field ?? ''}
              draggable={false}
              title="Name printed above the rule"
              onChange={(event) => {
                const next = band.items.slice();
                next[index] = { ...item, field: event.target.value || undefined };
                onChange({ ...band, items: next });
              }}
              className={fieldClass(undefined, 'w-36 shrink-0 text-sm')}
            >
              <option value="">(blank line)</option>
              {/* A name printed above the rule, so the totals are no use here
                  -- and neither are the hotel's bill figures, for the same
                  reason: nobody signs "4,830". */}
              {signatureFields
                .filter((field) => !['total', 'bill', 'receipt'].includes(field.group))
                .map((field) => (
                  <option key={field.key} value={field.key}>
                    {field.name}
                  </option>
                ))}
            </Select>

            <MoveButtons index={index} count={band.items.length} onMove={move} />

            <Button
              type="button"
              draggable={false}
              title="Remove this signature"
              onClick={() =>
                onChange({ ...band, items: band.items.filter((_, at) => at !== index) })
              }
              className="rounded p-1 text-danger hover:bg-gray-100 dark:hover:bg-meta-4"
            >
              <FiTrash2 />
            </Button>
          </li>
        ))}
      </ul>

      <Button
        type="button"
        onClick={() => onChange({ ...band, items: [...band.items, { label: 'Signature' }] })}
        className="rounded-sm border border-dashed border-[rgb(var(--c-border))] px-2 py-1 text-sm text-[rgb(var(--c-text))] hover:bg-gray-100 dark:hover:bg-meta-4"
      >
        Add a signature line
      </Button>
    </div>
  );
};
