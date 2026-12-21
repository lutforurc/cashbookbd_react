import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import httpService from "../../../services/httpService";
import i18n from "../../../../i18n";
import { API_SALARY_GENERATE_URL, API_SALARY_SHEET_PRINT_URL, API_SALARY_SHEET_ROW_DELETE_URL, API_SALARY_SHEET_UPDATE_URL, API_SALARY_VIEW_URL } from "../../../services/apiRoutes";

/* ================= TYPES ================= */

interface Designation {
  id: number;
  name: string;
}

export interface SalaryEmployee {
  id: number;
  employee_serial: string;
  name: string;
  bangla: string;
  basic_salary: number;
  house_rent: number;
  medical_allowance: number;
  others_allowance: number;
  loan_deduction: number;
  others_deduction: number;
  joning_dt: string;
  designation: number;
  serial_no: number;
  designation_name?: string;
  designations?: Designation;
}

interface SalaryRow {
  id: number;
  serial_no: number;
  name: string;
  designation_name: string;
  basic_salary: number;
  others_allowance: number;
  loan_deduction: number;
  net_deduction: number;
  overtime_minutes?: number;
  overtime_amount?: number;
}

interface SalaryViewRequest {
  branch_id: number;
  level_ids?: number[]
  month_id: string; // "YYYY-MM"
  employment_type?: string;
  salary_sheet_type?: string;
}

interface SalaryState {
  salaryEmployees: SalaryEmployee[];
  salarySheet: any;
  loading: boolean;
  error: string | null;
  message: string | null;
}

interface SalaryGenerateRequest {
  branch_id: number;
  level_ids?: number[]; 
  designation_id?: number;
  month_id: string;
  employees: SalaryRow[]; // ✅ অবশ্যই এখানে
  group?: any;
  salary_sheet_type?: string;
  project_id?: number;
  building_id?: number;
}

/* ================= INITIAL STATE ================= */

const initialState: SalaryState = {
  salaryEmployees: [],
  salarySheet: null,
  loading: false,
  error: null,
  message: null,
};

/* ================= ASYNC THUNK ================= */

export const salaryView = createAsyncThunk<
  {
    success: boolean;
    message: string;
    data: {
      data: SalaryEmployee[];
    };
  },
  SalaryViewRequest,
  { rejectValue: string }
>(
  "salary/salaryView",
  async (payload, { rejectWithValue }) => {
    try {
      const res = await httpService.post(API_SALARY_VIEW_URL, payload);

      if (res.data?.success === true) {
        return res.data; // ✅ object return
      }

      return rejectWithValue(res.data?.message || i18n.t("hrmSalary.noSalaryData"));
    } catch (error: any) {
      return rejectWithValue(
        error?.response?.data?.message ||
        error.message ||
        i18n.t("hrmSalary.fetchFailed")
      );
    }
  }
);

export const salarySheetPrint = createAsyncThunk<
  any,
  SalaryGenerateRequest,
  { rejectValue: string }
>(
  "salary/salarySheetPrint",
  async (payload, { rejectWithValue }) => {
    try {
      const res = await httpService.post(API_SALARY_SHEET_PRINT_URL, payload);

      // ✅ Laravel returns data directly
      return res.data;

    } catch (error: any) {
      return rejectWithValue(
        error?.response?.data?.error ||
        error?.response?.data?.message ||
        error.message ||
        i18n.t("hrmSalary.generateFailed")
      );
    }
  }
);

export const salaryGenerate = createAsyncThunk<any, SalaryGenerateRequest, { rejectValue: string }>("salary/salaryGenerate", async (payload, { rejectWithValue }) => {
  try {
    const res = await httpService.post(API_SALARY_GENERATE_URL, payload);

    if (res.data?.success === true) {
      return res.data;
    }

    return rejectWithValue(
      res.data?.message || i18n.t("hrmSalary.generationFailed")
    );
  } catch (error: any) {
    return rejectWithValue(
      error?.response?.data?.message ||
      error.message ||
      i18n.t("hrmSalary.generateFailed")
    );
  }
}
);

export const salarySheetUpdate = createAsyncThunk<any, any, { rejectValue: string }>(
  "salary/salarySheetUpdate",
  async (payload, { rejectWithValue }) => {
    try {
      const res = await httpService.post(API_SALARY_SHEET_UPDATE_URL, payload);

      if (res.data?.success === true) {
        return res.data;
      }

      return rejectWithValue(res.data?.message || i18n.t("hrmSalary.updateFailed"));
    } catch (error: any) {
      return rejectWithValue(
        error?.response?.data?.error ||
        error?.response?.data?.message ||
        error.message ||
        i18n.t("hrmSalary.sheetUpdateFailed")
      );
    }
  }
);

export const salarySheetRowDelete = createAsyncThunk<any, any, { rejectValue: string }>(
  "salary/salarySheetRowDelete",
  async (payload, { rejectWithValue }) => {
    try {
      const res = await httpService.post(API_SALARY_SHEET_ROW_DELETE_URL, payload);

      if (res.data?.success === true) {
        return res.data;
      }

      return rejectWithValue(res.data?.message || i18n.t("hrmSalary.rowDeleteFailed"));
    } catch (error: any) {
      return rejectWithValue(
        error?.response?.data?.error ||
        error?.response?.data?.message ||
        error.message ||
        i18n.t("hrmSalary.deleteRowFailed")
      );
    }
  }
);



/* ================= SLICE ================= */

const salarySlice = createSlice({
  name: "salary",
  initialState,
  reducers: {
    clearSalaryData(state) {
      state.salaryEmployees = [];
      state.loading = false;
      state.error = null;
      state.message = null;
    },
  },
  extraReducers: (builder) => {
    builder
      /* ===== Salary View ===== */
      .addCase(salaryView.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.message = null;
      })
      .addCase(
        salaryView.fulfilled,
        (state, action: PayloadAction<SalaryEmployee[]>) => {
          state.loading = false;
          state.salaryEmployees = action.payload;
          state.message = "Salary data fetched successfully";
        }
      )
      .addCase(salaryView.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || i18n.t('hrmUi.Failed to fetch salary data');
      })

      /* ===== Salary Generate ===== */
      .addCase(salarySheetPrint.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.message = null;
      })
      .addCase(salarySheetPrint.fulfilled, (state, action) => {
        state.loading = false;
        state.salarySheet = action.payload;
        state.message = action.payload?.message || "Salary generated successfully";
      })
      .addCase(salarySheetPrint.rejected, (state, action) => {
        state.loading = false;
        state.error =
          action.payload || i18n.t('hrmUi.Failed to generate salary');
      })
      /* ===== Salary Generate ===== */
      .addCase(salaryGenerate.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.message = null;
      })
      .addCase(salaryGenerate.fulfilled, (state, action) => {
        state.loading = false;
        state.message =
          action.payload?.message || "Salary generated successfully";
      })
      .addCase(salaryGenerate.rejected, (state, action) => {
        state.loading = false;
        state.error =
          action.payload || i18n.t('hrmUi.Failed to generate salary');
      })
      .addCase(salarySheetUpdate.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.message = null;
      })
      .addCase(salarySheetUpdate.fulfilled, (state, action) => {
        state.loading = false;
        state.message =
          action.payload?.message || "Salary sheet updated successfully";
      })
      .addCase(salarySheetUpdate.rejected, (state, action) => {
        state.loading = false;
        state.error =
          action.payload || i18n.t('hrmUi.Failed to update salary sheet');
      })
      .addCase(salarySheetRowDelete.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.message = null;
      })
      .addCase(salarySheetRowDelete.fulfilled, (state, action) => {
        state.loading = false;
        state.message =
          action.payload?.message || "Salary row deleted successfully";
      })
      .addCase(salarySheetRowDelete.rejected, (state, action) => {
        state.loading = false;
        state.error =
          action.payload || i18n.t('hrmUi.Failed to delete salary row');
      });
  },
});

/* ================= EXPORT ================= */

export const { clearSalaryData } = salarySlice.actions;

export default salarySlice.reducer;
