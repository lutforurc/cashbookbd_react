// Local calendar date as YYYY-MM-DD. Never toISOString(): that is UTC, which is
// still yesterday before 06:00 in Bangladesh.
export const localDate = (date: Date = new Date()): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
