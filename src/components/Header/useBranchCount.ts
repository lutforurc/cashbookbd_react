import { useEffect, useState } from 'react';
import { API_ALL_DDL_BRANCH_URL } from '../services/apiRoutes';
import httpService from '../services/httpService';

/**
 * How many branches this login may work in, asked once, when first `wanted`.
 * `null` until it is known, so nothing that offers a branch switch appears for
 * a user whose reach is one branch.
 */
const useBranchCount = (wanted: boolean): number | null => {
  const [branchCount, setBranchCount] = useState<number | null>(null);

  useEffect(() => {
    if (!wanted || branchCount !== null) return;

    let cancelled = false;

    httpService
      .get(`${API_ALL_DDL_BRANCH_URL}?own_company=1`)
      .then((res) => {
        if (cancelled) return;
        const list = res.data?.success ? res.data?.data?.data : null;
        setBranchCount(Array.isArray(list) ? list.length : 0);
      })
      .catch(() => {
        if (!cancelled) setBranchCount(0);
      });

    return () => {
      cancelled = true;
    };
  }, [wanted, branchCount]);

  return branchCount;
};

export default useBranchCount;
