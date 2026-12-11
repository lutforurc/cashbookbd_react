import store from '../../../store';

/**
 * An invoice total brought to the branch's Decimal Places the way
 * Branch Settings -> Rounding says -- the same rule the API saves with
 * (branchMoney() in helpers.php), so the screen shows what will be posted.
 * Only for invoice totals; line qty/rate are never passed through here.
 */
const branchMoney = (value: number): number => {
  const branch = store.getState()?.settings?.data?.branch;
  const raw = Number(branch?.decimal_places);
  const places = Number.isFinite(raw) && branch?.decimal_places !== null && branch?.decimal_places !== ''
    ? Math.min(Math.max(Math.trunc(raw), 0), 4)
    : 2;
  const amount = Number(value) || 0;
  const factor = 10 ** places;
  // Round to 6 places first so 44000.76 * 100 = 4400075.999.. isn't misread.
  const scaled = Number((amount * factor).toFixed(6));
  switch (branch?.rounding_mode) {
    case 'up':
      return Math.ceil(scaled) / factor;
    case 'down':
      return Math.floor(scaled) / factor;
    default:
      return Math.round(scaled) / factor;
  }
};

export default branchMoney;
