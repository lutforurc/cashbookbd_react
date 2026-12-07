import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import httpService from '../../../services/httpService';
import i18n from '../../../../i18n';
import {
  API_EMPLOYEE_DDL_SEARCH_URL,
  API_EMPLOYEE_LOAN_BALANCE_URL,
  API_EMPLOYEE_LOAN_DISBURSEMENT_URL,
  API_EMPLOYEE_LOAN_LEDGER_URL,
  API_EMPLOYEE_LOAN_SEARCH_URL,
  API_EMPLOYEE_LOAN_UPDATE_URL,
} from '../../../services/apiRoutes';

// ===== Types =====
export type Coal4Item = {
  value: string | number;
  label: string;
  id?: number | string;
  name?: string;
  l3_name?: string;
  l2_name?: string;
  employment_type?: string;
  shift_id?: string | number;
  is_night_shift?: string | number;
};

// Loan Disbursement Types
export type LoanDisbursementPayload = {
  employee_id: number | string;
  amount: number;
  disbursement_date?: string; // "YYYY-MM-DD"
  remarks?: string;
  manual_voucher_no?: string;
  /** Monthly installment; null/0 = the salary sheet takes the whole balance. */
  installment?: number | null;
};

export type LoanDisbursementResponse = {
  id?: number | string;
  employee_id?: number | string;
  amount?: number;
  disbursement_date?: string;
  remarks?: string;
  [key: string]: any;
};

// ✅ Loan Ledger Types
export type LoanLedgerPayload = {
  ledger_id: number | string;
  startdate: string; // "DD/MM/YYYY" (Laravel: d/m/Y)
  enddate: string; // "DD/MM/YYYY"
};

export type LoanLedgerRow = {
  id: number | string;
  remarks: string;
  vr_no: string | null;
  vr_date: string | null;
  received_amt: number;
  payment_amt: number;
  balance?: number; // opening row has this
};

export type LoanLedgerData = {
  opening: LoanLedgerRow;
  details: LoanLedgerRow[];
};

export type LoanBalanceRow = {
  id?: number | string;
  employee_name?: string;
  designation?: string;
  total_senction?: number | string;
  total_payment?: number | string;
  installment?: number | string;
  balance?: number | string;
  [key: string]: any;
};

type Coal4State = {
  // existing (DDL)
  ddl: Coal4Item[];
  loading: boolean;
  error: string | null;

  // Loan Disbursement
  disbursementSubmitting: boolean;
  disbursementSuccess: boolean;
  disbursementData: LoanDisbursementResponse | null;
  disbursementError: string | null;

  // ✅ Loan Ledger
  ledgerLoading: boolean;
  ledgerData: LoanLedgerData | null;
  ledgerError: string | null;

  // Loan Balance List
  loanBalanceLoading: boolean;
  loanBalanceData: LoanBalanceRow[] | null;
  loanBalanceError: string | null;
};

const initialState: Coal4State = {
  ddl: [],
  loading: false,
  error: null,

  disbursementSubmitting: false,
  disbursementSuccess: false,
  disbursementData: null,
  disbursementError: null,

  ledgerLoading: false,
  ledgerData: null,
  ledgerError: null,

  loanBalanceLoading: false,
  loanBalanceData: null,
  loanBalanceError: null,
};

// ===== Thunk: Employee DDL Search (আগেরটাই) =====
export const employeeLoan = createAsyncThunk<
  Coal4Item[],
  { searchName: string; [key: string]: any },
  { rejectValue: string }
>('employeeLoan/employeeLoan', async ({ searchName, ...filters }, thunkAPI) => {
  try {
    const response = await httpService.get(API_EMPLOYEE_DDL_SEARCH_URL, {
      params: {
        searchName,
        ...Object.fromEntries(
          Object.entries(filters).filter(([, value]) => value !== undefined && value !== null && value !== ''),
        ),
      },
    });

    const raw = response.data;
    const list: any[] = raw?.data?.data ?? raw?.data ?? raw ?? [];

    const normalized: Coal4Item[] = list.map((x: any) => {
      if (x?.value !== undefined && x?.label !== undefined) return x;

      return {
        value: x?.id,
        label:
          x?.label ??
          (x?.l3_name || x?.l2_name
            ? `${x?.name} (${x?.l3_name ?? ''}${
                x?.l2_name ? ' / ' + x?.l2_name : ''
              })`
            : x?.name),
        ...x,
      };
    });

    return normalized;
  } catch (error: any) {
    const message =
      error?.response?.data?.message ||
      error?.message ||
      i18n.t('hrmUi.Failed to fetch COA L4 DDL');
    return thunkAPI.rejectWithValue(message);
  }
});

// ===== Thunk: Loan Disbursement (নতুন) =====
export const employeeLoanDisbursement = createAsyncThunk<LoanDisbursementResponse,LoanDisbursementPayload,{ rejectValue: string }>('employeeLoan/employeeLoanDisbursement', async (payload, thunkAPI) => {
  try {
    const response = await httpService.post(
      API_EMPLOYEE_LOAN_DISBURSEMENT_URL,
      payload
    );

    const raw = response.data;
    const data = raw?.data?.data ?? raw?.data ?? raw ?? null;

    return (data ?? {}) as LoanDisbursementResponse;
  } catch (error: any) {
    const message =
      error?.response?.data?.message ||
      error?.message ||
      i18n.t('hrmLoan.createFailed');
    return thunkAPI.rejectWithValue(message);
  }
});

// ===== Type: Loan edit (search/update) =====
export type LoanEditData = {
  main_trx_id: number;
  vr_no: string;
  vr_date: string;
  loan_master_id: number;
  loan_detail_id: number;
  is_approved: number;
  account: string;
  accountName: string;
  remarks: string;
  amount: number;
  /** The number on the paper voucher; '' where none was written. */
  manual_voucher_no?: string;
  /** Monthly installment; null/0 = the salary sheet takes the whole balance. */
  installment?: number | null;
};

// ===== Thunk: Loan Search by voucher number (edit lookup) =====
export const employeeLoanSearch = createAsyncThunk<
  LoanEditData,
  { vr_no: string },
  { rejectValue: string }
>('employeeLoan/employeeLoanSearch', async (payload, thunkAPI) => {
  try {
    const response = await httpService.post(API_EMPLOYEE_LOAN_SEARCH_URL, payload);
    const raw = response.data;

    if (raw?.success === false) {
      return thunkAPI.rejectWithValue(raw?.message || i18n.t('hrmLoan.notFound'));
    }

    const data = raw?.data?.data ?? null;
    if (!data) {
      return thunkAPI.rejectWithValue(i18n.t('hrmLoan.notFoundForVoucher'));
    }

    return data as LoanEditData;
  } catch (error: any) {
    const message =
      error?.response?.data?.message || error?.message || i18n.t('hrmLoan.searchFailed');
    return thunkAPI.rejectWithValue(message);
  }
});

// ===== Thunk: Loan Update (edit save) =====
export const employeeLoanUpdate = createAsyncThunk<
  { message: string; vr_no?: string },
  {
    loan_detail_id: number;
    main_trx_id?: number;
    account: string;
    accountName: string;
    remarks: string;
    amount: number;
    manual_voucher_no?: string;
    installment?: number | null;
  },
  { rejectValue: string }
>('employeeLoan/employeeLoanUpdate', async (payload, thunkAPI) => {
  try {
    const response = await httpService.post(API_EMPLOYEE_LOAN_UPDATE_URL, payload);
    const raw = response.data;

    if (raw?.success === false) {
      return thunkAPI.rejectWithValue(raw?.message || i18n.t('hrmLoan.updateFailed'));
    }

    return {
      message: raw?.message || i18n.t('hrmLoan.updated'),
      vr_no: raw?.data?.data?.vr_no,
    };
  } catch (error: any) {
    const message =
      error?.response?.data?.message || error?.message || i18n.t('hrmLoan.updateFailed');
    return thunkAPI.rejectWithValue(message);
  }
});

// ✅ Thunk: Loan Ledger (নতুন)
export const employeeLoanLedger = createAsyncThunk<LoanLedgerData,LoanLedgerPayload,{ rejectValue: string }>('employeeLoan/employeeLoanLedger', async (payload, thunkAPI) => {
  try {
    const response = await httpService.post(API_EMPLOYEE_LOAN_LEDGER_URL, payload);

    const raw = response.data;
    const data = raw?.data?.data ?? raw?.data ?? raw ?? null;

    return (data ?? {}) as LoanLedgerData;
  } catch (error: any) {
    const message =
      error?.response?.data?.message || error?.message || i18n.t('hrmLoan.ledgerFailed');
    return thunkAPI.rejectWithValue(message);
  }
});

export const employeeLoanBalance = createAsyncThunk<
  LoanBalanceRow[],
  { branchId?: number | string | null; searchName?: string } | void,
  { rejectValue: string }
>('employeeLoan/employeeLoanBalance',
  async (payload, thunkAPI) => {
    try {
      const branchId = payload && typeof payload === 'object' ? payload.branchId : null;
      const searchName = payload && typeof payload === 'object' ? payload.searchName : '';
      const response = await httpService.get(API_EMPLOYEE_LOAN_BALANCE_URL, {
        params: {
          ...(branchId ? { branch_id: branchId } : {}),
          ...(searchName ? { searchName } : {}),
        },
      });
      const raw = response.data;
      const data = raw?.data?.data ?? raw?.data ?? raw ?? [];
      return Array.isArray(data) ? data : [];
    } catch (error: any) {
      const message =
        error?.response?.data?.message || error?.message || i18n.t('hrmLoan.balanceFailed');
      return thunkAPI.rejectWithValue(message);
    }
  }
);

// ===== Slice =====
const employeeLoanSlice = createSlice({name: 'employeeLoan',initialState,reducers: { 
    clearCoal4Ddl(state) {
      state.ddl = [];
      state.error = null;
      state.loading = false;
    },

    // Loan Disbursement
    resetLoanDisbursement(state) {
      state.disbursementSubmitting = false;
      state.disbursementSuccess = false;
      state.disbursementData = null;
      state.disbursementError = null;
    },
    clearLoanDisbursementError(state) {
      state.disbursementError = null;
    },

    // ✅ Loan Ledger
    resetLoanLedger(state) {
      state.ledgerLoading = false;
      state.ledgerData = null;
      state.ledgerError = null;
    },
    clearLoanLedgerError(state) {
      state.ledgerError = null;
    },
    clearLoanBalanceError(state) {
      state.loanBalanceError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // ===== employeeLoan (DDL) =====
      .addCase(employeeLoan.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(employeeLoan.fulfilled, (state, action: PayloadAction<Coal4Item[]>) => {
        state.loading = false;
        state.ddl = action.payload;
      })
      .addCase(employeeLoan.rejected, (state, action) => {
        state.loading = false;
        state.ddl = [];
        state.error = (action.payload as string) || i18n.t('hrmUi.Failed to fetch data');
      })

      // ===== LoanDisbursement =====
      .addCase(employeeLoanDisbursement.pending, (state) => {
        state.disbursementSubmitting = true;
        state.disbursementSuccess = false;
        state.disbursementError = null;
        state.disbursementData = null;
      })
      .addCase(
        employeeLoanDisbursement.fulfilled,
        (state, action: PayloadAction<LoanDisbursementResponse>) => {
          state.disbursementSubmitting = false;
          state.disbursementSuccess = true;
          state.disbursementData = action.payload;
        }
      )
      .addCase(employeeLoanDisbursement.rejected, (state, action) => {
        state.disbursementSubmitting = false;
        state.disbursementSuccess = false;
        state.disbursementData = null;
        state.disbursementError =
          (action.payload as string) || i18n.t('hrmLoan.createFailed');
      })

      // ✅ ===== Loan Ledger =====
      .addCase(employeeLoanLedger.pending, (state) => {
        state.ledgerLoading = true;
        state.ledgerError = null;
        state.ledgerData = null;
      })
      .addCase(employeeLoanLedger.fulfilled, (state, action: PayloadAction<LoanLedgerData>) => {
        state.ledgerLoading = false;
        state.ledgerData = action.payload;
      })
      .addCase(employeeLoanLedger.rejected, (state, action) => {
        state.ledgerLoading = false;
        state.ledgerData = null;
        state.ledgerError = (action.payload as string) || i18n.t('hrmLoan.ledgerFailed');
      })

      // ===== Loan Balance =====
      .addCase(employeeLoanBalance.pending, (state) => {
        state.loanBalanceLoading = true;
        state.loanBalanceError = null;
      })
      .addCase(employeeLoanBalance.fulfilled, (state, action: PayloadAction<LoanBalanceRow[]>) => {
        state.loanBalanceLoading = false;
        state.loanBalanceData = action.payload;
      })
      .addCase(employeeLoanBalance.rejected, (state, action) => {
        state.loanBalanceLoading = false;
        state.loanBalanceData = [];
        state.loanBalanceError = (action.payload as string) || i18n.t('hrmLoan.balanceFailed');
      });
  },
});

export const {
  clearCoal4Ddl,
  resetLoanDisbursement,
  clearLoanDisbursementError,
  resetLoanLedger,
  clearLoanLedgerError,
  clearLoanBalanceError,
} = employeeLoanSlice.actions;

export default employeeLoanSlice.reducer;
