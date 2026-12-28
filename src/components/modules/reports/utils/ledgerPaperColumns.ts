import { composedPattern } from '../../../utils/print-designer/printTemplate';
import type { TableColumn } from '../../../utils/print-designer/printTemplate';

/*
 * A ledger's screen follows its saved paper through paperScreenColumns.tsx (the
 * paper's own cell rules, column by column). What is left here is the one fact
 * the screen's OWN columns still need from the paper.
 */

/**
 * Whether the paper prints the vehicle number INSIDE its Product & Details
 * cell, so the screen's own cell shows it there too.
 *
 * The adapter's ready-made block (multi line, one line, and the old
 * `product_lines`) always carries it; the composed column only where its
 * pattern -- its own, or the default -- names {vehicle_no}. No saved paper:
 * false, and the screen keeps its separate Vehicle column.
 */
export const paperShowsVehicleInDetails = (paper: TableColumn[] | null): boolean =>
  !!paper?.some((column) =>
    column.field === 'product_details_format'
      ? composedPattern(column).includes('{vehicle_no}')
      : ['product_details_lines', 'product_details_flat', 'product_lines'].includes(column.field),
  );
