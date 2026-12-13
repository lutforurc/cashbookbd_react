/** The ready-made report ranges, counted from the branch's business date. */
export const datePresets = (base: Date, fyStartMonth = 7): { label: string; from: Date; to: Date }[] => {
  const y = base.getFullYear();
  const m = base.getMonth();
  const yesterday = new Date(y, m, base.getDate() - 1);

  return [
    { label: 'Today', from: base, to: base },
    { label: 'Yesterday', from: yesterday, to: yesterday },
    { label: 'This Month', from: new Date(y, m, 1), to: base },
    { label: 'Last Month', from: new Date(y, m - 1, 1), to: new Date(y, m, 0) },
    { label: 'This Financial Year', from: new Date(m + 1 >= fyStartMonth ? y : y - 1, fyStartMonth - 1, 1), to: base },
  ];
};
