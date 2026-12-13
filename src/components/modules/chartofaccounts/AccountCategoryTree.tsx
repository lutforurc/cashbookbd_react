import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiChevronDown, FiChevronUp } from 'react-icons/fi';
import { FIELD_BASE, FIELD_LABEL } from '../../../theme/fieldStyles';

type Group = { id: number; top: string; name: string };

/** The account categories as a tree: the main class, its groups indented under it. */
const AccountCategoryTree = ({ value, onChange, groups }: { value: string; onChange: (id: string) => void; groups: Group[] }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const chosen = groups.find((group) => String(group.id) === value);
  const tops = Array.from(new Set(groups.map((group) => group.top)));

  return (
    <div
      className="relative"
      // Closes when focus leaves the box and its list.
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOpen(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <label className={`${FIELD_LABEL} text-sm`}>{t('uiLabel.Account Category')}</label>
      <button
        type="button"
        className={`${FIELD_BASE} flex w-full items-center justify-between gap-2 px-3 text-left`}
        onClick={() => setOpen((was) => !was)}
        aria-expanded={open}
      >
        <span className={chosen ? '' : 'text-[rgb(var(--c-text-muted))]'}>
          {chosen ? chosen.name : t('uiLabel.Select Account Category')}
        </span>
        {open ? <FiChevronUp /> : <FiChevronDown />}
      </button>
      {open ? (
        <div className="absolute inset-x-0 top-full z-10 max-h-60 overflow-y-auto rounded-b border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-xl">
          {tops.map((top) => (
            <div key={top}>
              <p className="px-3 py-1.5 text-sm font-semibold">{top}</p>
              {groups
                .filter((group) => group.top === top)
                .map((group) => (
                  <button
                    key={group.id}
                    type="button"
                    className={`block w-full py-1.5 pl-7 pr-3 text-left text-sm hover:bg-blue-500/10 ${String(group.id) === value ? 'bg-blue-500/15 font-medium' : ''}`}
                    onClick={() => {
                      onChange(String(group.id));
                      setOpen(false);
                    }}
                  >
                    {group.name}
                  </button>
                ))}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
};

export default AccountCategoryTree;
