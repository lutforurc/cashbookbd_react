import { ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Pagination from '../../utils/utils-functions/Pagination';
import { Select } from '../../utils/fields/FormControls';
import { FIELD_SELECT } from '../../../theme/fieldStyles';

/** Rows a page, the user's pick (0 = all). */
const PAGE_SIZES = [10, 20, 50, 100, 500, 0];

/**
 * Pages cut in the browser from a list already loaded whole. Back to page 1
 * when the page size or any of `resetOn` changes; a reload keeps the page
 * while it still exists.
 */
export const usePaged = <T,>(items: T[], resetOn: unknown[] = []) => {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(50);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setPage(1), [perPage, ...resetOn]);

  const size = perPage || items.length || 1;
  const lastPage = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(page, lastPage);

  return {
    rows: items.slice((current - 1) * size, current * size),
    /** Rows before this page, for a serial number that runs on across pages. */
    offset: (current - 1) * size,
    current,
    lastPage,
    perPage,
    setPage,
    setPerPage,
  };
};

/** Under a table: the page-size pick, a count line (children) and the page buttons. */
export const PagerBar = ({ pager, children }: { pager: ReturnType<typeof usePaged>; children?: ReactNode }) => {
  const { t } = useTranslation();

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm print:hidden">
      <div className="flex items-center gap-2">
        <label htmlFor="hkPerPage" className="text-[rgb(var(--c-text-muted))]">
          {t('halkhata:perPage')}
        </label>
        <Select
          id="hkPerPage"
          value={String(pager.perPage)}
          onChange={(e) => pager.setPerPage(Number(e.target.value))}
          className={`${FIELD_SELECT} block p-1.5 text-sm`}
        >
          {PAGE_SIZES.map((n) => (
            <option key={n} value={n}>
              {n || t('halkhata:perPageAll')}
            </option>
          ))}
        </Select>
        <span className="text-[rgb(var(--c-text-muted))]">{children}</span>
      </div>
      {pager.lastPage > 1 && <Pagination currentPage={pager.current} totalPages={pager.lastPage} handlePageChange={pager.setPage} />}
    </div>
  );
};
