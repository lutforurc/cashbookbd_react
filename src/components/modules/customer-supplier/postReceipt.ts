import httpService from '../../services/httpService';
import { API_CASH_RECEIVED_URL } from '../../services/apiRoutes';
import { extractVoucherNo } from '../transactions/extractVoucherNo';

/** One party's cash receipt: the same single line the Cash Received screen posts. */
export const postReceipt = async (party: any, amount: number, remarks: string) => {
  const { data } = await httpService.post(API_CASH_RECEIVED_URL, [
    { id: Date.now(), mtmId: '', account: party.coa4_id, accountName: party.name, remarks: remarks.trim(), amount },
  ]);
  // A refusal (a closed year, an unbalanced voucher) arrives as HTTP 200.
  if (!data?.success) throw new Error(data?.error?.message || data?.message || '');
  const said = data?.data?.data;
  return extractVoucherNo(typeof said === 'string' ? said : data?.message);
};
