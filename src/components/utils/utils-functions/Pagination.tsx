import React from 'react';
import { Button } from '../../../pages/UiElements/CustomButtons';
import { useTranslation } from 'react-i18next';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  handlePageChange: (page: number) => void;
  /** Spacing above the buttons; pass "mt-0" when they share a row with other controls. */
  className?: string;
}

const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  handlePageChange,
  className = 'mt-4',
}) => {
  const { t } = useTranslation();
  const getPageNumbers = () => {
    const pages = [];
    const maxPagesToShow = 5; // How many page buttons to show at once

    if (totalPages <= maxPagesToShow) {
      // If the total pages are less than or equal to maxPagesToShow, show all pages
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (currentPage <= 3) {
        // Show first few pages and ellipsis
        for (let i = 1; i <= 4; i++) {
          pages.push(i);
        }
        pages.push('...');
        pages.push(totalPages);
      } else if (currentPage > totalPages - 3) {
        // Show last few pages and ellipsis
        pages.push(1);
        pages.push('...');
        for (let i = totalPages - 3; i <= totalPages; i++) {
          pages.push(i);
        }
      } else {
        // Show current, previous, next, and ellipses
        pages.push(1);
        pages.push('...');
        pages.push(currentPage - 1);
        pages.push(currentPage);
        pages.push(currentPage + 1);
        pages.push('...');
        pages.push(totalPages);
      }
    }

    return pages;
  };

  return (
    <div className={`flex flex-wrap items-center justify-end gap-2 ${className}`}>
      {/* Previous Button */}
      <Button
        variant="default"
        className="px-3 py-1 rounded-xs hover:text-white disabled:bg-gray-400 disabled:text-black"
        disabled={currentPage === 1}
        onClick={() => handlePageChange(currentPage - 1)}
      >
        {t('uiLabel.Previous')}
      </Button>

      {/* Page Numbers */}
      {getPageNumbers().map((page, index) =>
        typeof page === 'number' ? (
          <Button
            key={index}
            variant={currentPage === page ? 'primary' : 'outline'}
            className="px-3 py-1 rounded-xs"
            onClick={() => handlePageChange(page)}
          >
            {page}
          </Button>
        ) : (
          <span key={index} className="px-3 py-1">
            ...
          </span>
        ),
      )}

      {/* Next Button */}
      <Button
        variant="default"
        className="px-3 py-1 rounded-xs hover:text-white disabled:bg-gray-400"
        disabled={currentPage >= totalPages}
        onClick={() => handlePageChange(currentPage + 1)}
      >
        {t('uiLabel.Next')}
      </Button>
    </div>
  );
};

export default Pagination;
