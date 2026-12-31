import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import httpService from "../../../services/httpService";
import {

  API_BRANCH_STATUS_URL,
  API_EMPLOYEE_DDL_LIST_URL,
  API_EMPLOYEE_EDIT_URL,
  API_EMPLOYEE_FROM_UI_URL,
  API_EMPLOYEE_LIST_URL,
  API_EMPLOYEE_SETTINGS_URL,
  API_EMPLOYEE_STATUS_URL,
  API_EMPLOYEE_STORE_URL,
  API_EMPLOYEE_UPDATE_URL,
  API_FULL_SALARY_PAYMENT_URL,
  API_SALARY_SHEET_URL,
} from "../../../services/apiRoutes";
import i18n from '../../../../i18n';

/* ================= TYPES ================= */

/* ---------- Employee (DDL / Dropdown) ---------- */
export interface EmployeeDDL {
  id: number;
  name: string;
}

/* ---------- Employee List ---------- */
export interface Employee {
  id: number;
  name: string;
  father_name: string | null;
  mobile: string;
  designation: string;
  branch_id: number;
  status: "Active" | "Inactive";
  joining_date: string;
}

export interface EmployeeListResponse {
  data: Employee[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface EmployeeListParams {
  page?: number;
  per_page?: number;
  branch_id?: number; 
  search?: string;
  level_ids?: Array<number | string>;
  designation_id?: number | string;
  department_id?: number | string;
  /** 1 active, 0 turned off; left out, both. */
  status?: number;
  /** 1: only those still missing a father's name, mobile or date of birth. */
  incomplete?: number;
}

/* ---------- Employee Settings (Dropdown) ---------- */
export interface Branch {
  id: number;
  name: string;
}

export interface Designation {
  id: number;
  name: string;
}

export interface EmployeeGroup {
  id: number;
  name: string;
}

export interface EmployeeSettingsResponse {
  branches: Branch[];
  designations: Designation[];
  employee_groups: EmployeeGroup[];
  statuses: string[];
  genders: string[];
}

/* ---------- Request Payload ---------- */
export interface EmployeeDDLRequest {
  branchId: number;
}

/* ================= STATE ================= */

interface EmployeeState {
  employees: EmployeeListResponse | null;
  employee: any;
  salary: any;
  employeeDDL: EmployeeDDL[];
  employeeSettings: EmployeeSettingsResponse | null;

  loading: boolean;
  error: string | null;
  message: string | null; // ✅ NEW
}

const initialState: EmployeeState = {
  employees: null,
  employee: {},
  salary: [],
  employeeDDL: [],
  employeeSettings: null,
  loading: false,
  error: null,
  message: null, // ✅ NEW
};


export interface SalarySheetRow {
  serial_no: number;
  main_trx_id: number;
  payment_month: string;
  payment_year: string;
  total_employee: number;
  gross_salary: number;
  net_salary: number;
  payment_amount: number;
  total_deduction: number;
  main_trx: {
    id: number;
    vr_no: string;
    vr_date: string;
    branch_id: number;
    status: number;
  };
}

export interface SalarySheetApiResponse {
  success: boolean;
  message: string;
  data: {
    data: SalarySheetRow[];
    transaction_date: string;
  };
}
/* ---------- Update Employee ---------- */
export const updateEmployee = createAsyncThunk<{ message: string }, { id: number; data: any }, { rejectValue: string }>("employee/updateEmployee",
  async ({ id, data }, thunkAPI) => {
    try {
      const response = await httpService.post(
        `${API_EMPLOYEE_UPDATE_URL}${id}`,
        data
      );

      return response.data;
    } catch (error: any) {
      return thunkAPI.rejectWithValue(
        error.response?.data?.message ||
        error.message ||
        i18n.t('hrmUi.Failed to update employee')
      );
    }
  }
);




/* ---------- Update From UI ---------- */
export const updateEmployeeFromUI = createAsyncThunk<{ message: string }, { id: number; data: any }, { rejectValue: string }>("employee/updateEmployeeFromUI",
  async ({ id, data }, thunkAPI) => {
    try {
      const response = await httpService.post(`${API_EMPLOYEE_FROM_UI_URL}${id}`, data);
      return response.data;
    } catch (error: any) {
      return thunkAPI.rejectWithValue(
        error.response?.data?.message ||
        error.message ||
        i18n.t('hrmUi.Failed to update employee')
      );
    }
  }
);



/* ================= THUNKS ================= */

export const fetchEmployees = createAsyncThunk<EmployeeListResponse, EmployeeListParams | undefined, { rejectValue: string }>("employee/fetchEmployees", async (params = {}, thunkAPI) => {
  try {
    const response = await httpService.get(API_EMPLOYEE_LIST_URL, {
      params: {
        page: params.page ?? 1,
        per_page: params.per_page ?? 10,
        branch_id: params.branch_id ?? "",
        level_ids: params.level_ids ?? [],
        designation_id: params.designation_id ?? "",
        department_id: params.department_id ?? "",
        status: params.status ?? "",
        incomplete: params.incomplete ?? "",
        // The list's search box: name, Bangla name, Sal. Sl No, mobile or card no.
        search: params.search ?? ""
      },
    });
    return response.data as EmployeeListResponse;
  } catch (error: any) {
    return thunkAPI.rejectWithValue(
      error.response?.data?.message ||
      error.message ||
      i18n.t('hrmUi.Failed to fetch employees')
    );
  }
}
);

export interface SalarySheetParams {
  branch_id?: number;
  year_id?: number;
}


export const fetchSalarySheet = createAsyncThunk<
  SalarySheetApiResponse,
  SalarySheetParams | undefined,
  { rejectValue: string }
>(
  "employee/fetchSalarySheet",
  async (params = {}, thunkAPI) => {
    try {
      const response = await httpService.post(API_SALARY_SHEET_URL, {
        branch_id: params.branch_id,
        year_id: params.year_id,
      });

      return response.data;
    } catch (error: any) {
      return thunkAPI.rejectWithValue(
        error.response?.data?.message ||
        error.message ||
        i18n.t('hrmUi.Failed to fetch salary sheet')
      );
    }
  }
);



interface EmployeeStatusParams {
  id: number;
  enabled: number; // or boolean, depending on backend
}

interface EmployeeStatusResponse {
  success: boolean;
  data: any;
}

/* ---------- Employee full salary payment by salary sheet ---------- */
export const employeeSalaryPaymentFull = createAsyncThunk<{ message: string }, { data: any }, { rejectValue: string }>("employee/employeeSalaryPaymentFull",
  async (data, thunkAPI) => {
    try {
      const response = await httpService.post(`${API_FULL_SALARY_PAYMENT_URL}`, data);
      return response.data;
    } catch (error: any) {
      return thunkAPI.rejectWithValue(
        error.response?.data?.message ||
        error.message ||
        i18n.t('hrmUi.Failed to update employee')
      );
    }
  }
);


export const employeeStatus = createAsyncThunk<EmployeeStatusResponse, EmployeeStatusParams, { rejectValue: string }>("employee/employeeStatus", async ({ id, enabled }, thunkAPI) => {
  try {
    const response = await httpService.post(API_EMPLOYEE_STATUS_URL, {
      id,
      status: enabled,
    });

    return response.data;
  } catch (error: any) {
    return thunkAPI.rejectWithValue(
      error.response?.data?.message ||
      error.message ||
      i18n.t('hrmUi.Failed to update employee status')
    );
  }
}
);

export const fetchEmployeeSettings = createAsyncThunk<EmployeeSettingsResponse, void, { rejectValue: string }>("employee/fetchEmployeeSettings", async (_, thunkAPI) => {
  try {
    const response = await httpService.get(API_EMPLOYEE_SETTINGS_URL);
    return response.data as EmployeeSettingsResponse;
  } catch (error: any) {
    return thunkAPI.rejectWithValue(
      error.response?.data?.message ||
      error.message ||
      i18n.t('hrmUi.Failed to fetch employee settings')
    );
  }
});

export const getEmployeesDDL = createAsyncThunk<EmployeeDDL[], EmployeeDDLRequest, { rejectValue: { message: string } }>("employee/getEmployeesDDL", async (payload, { rejectWithValue }) => {
  try {
    const { data } = await httpService.post(API_EMPLOYEE_DDL_LIST_URL, {
      branchId: payload.branchId,
    });
    return data;
  } catch {
    return rejectWithValue({
      message: i18n.t('hrmUi.Failed to fetch employees'),
    });
  }
});


/* ---------- Store Employee ---------- */
export const storeEmployee = createAsyncThunk<{ message: string }, any, { rejectValue: string }>("employee/storeEmployee", async (payload, thunkAPI) => {
  try {
    const response = await httpService.post(
      API_EMPLOYEE_STORE_URL,
      payload
    );
    return response.data;
  } catch (error: any) {
    return thunkAPI.rejectWithValue(
      error.response?.data?.message ||
      error.message ||
      i18n.t('hrmUi.Failed to save employee')
    );
  }
}
);


export const fetchEmployeeById = createAsyncThunk<
  any,                // return type
  number,             // argument type (id)
  { rejectValue: string }
>(
  'employee/fetchEmployeeById',
  async (id, thunkAPI) => {
    try {
      const response = await httpService.get(
        `${API_EMPLOYEE_EDIT_URL}${id}`
      );

      // API structure অনুযায়ী
      if (response.data?.success) {
        return response.data.data.data;
      } else {
        return thunkAPI.rejectWithValue(
          response.data?.error?.message || i18n.t('hrmUi.Failed to fetch employee')
        );
      }
    } catch (error: any) {
      return thunkAPI.rejectWithValue(
        error.response?.data?.message ||
        error.message ||
        i18n.t('hrmUi.Failed to fetch employee')
      );
    }
  }
);

/* ================= SLICE ================= */

const employeeSlice = createSlice({
  name: "employees",
  initialState,
  reducers: {
    // ✅ SAME STYLE AS installmentSlice
    setLoading(state, action: PayloadAction<boolean>) {
      state.loading = action.payload;
    },
    setMessage(state, action: PayloadAction<string | null>) {
      state.message = action.payload;
    },
    clearEmployees(state) {
      state.employees = null;
      state.employee = {};
      state.salary = [];
      state.employeeDDL = [];
      state.employeeSettings = null;
      state.loading = false;
      state.error = null;
      state.message = null;
    },
  },
  extraReducers: (builder) => {
    builder
      /* ===== Employee List ===== */
      .addCase(fetchEmployees.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(
        fetchEmployees.fulfilled,
        (state, action: PayloadAction<EmployeeListResponse>) => {
          state.loading = false;
          state.employees = action.payload;
        }
      )
      .addCase(fetchEmployees.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || i18n.t('hrmUi.Failed to fetch employees');
      })

      .addCase(employeeStatus.pending, (state) => {
        state.loading = true;
      })
      .addCase(employeeStatus.fulfilled, (state, action) => {
        state.loading = false;
      })
      .addCase(employeeStatus.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? null;
      })

      .addCase(employeeSalaryPaymentFull.pending, (state) => {
        state.loading = true;
      })
      .addCase(employeeSalaryPaymentFull.fulfilled, (state, action) => {
        state.loading = false;
        state.message = action.payload.message || "Salary payment processed successfully";
      })
      .addCase(employeeSalaryPaymentFull.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? null;
      })


      .addCase(fetchSalarySheet.pending, (state) => { state.loading = true; state.error = null; })
      .addCase(fetchSalarySheet.fulfilled, (state, action) => {
        state.loading = false;
        state.salary = action.payload.data.data; // ✅ THIS IS THE KEY FIX
      })
      .addCase(fetchSalarySheet.rejected, (state, action) => { state.loading = false; state.error = action.payload || i18n.t('hrmUi.Failed to fetch employee'); })


      /* ===== Update Employee ===== */
      .addCase(updateEmployee.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.message = null;
      })
      .addCase(updateEmployee.fulfilled, (state, action) => {
        state.loading = false;
        state.message = action.payload.message || i18n.t('hrmUi.Employee updated successfully');
      })
      .addCase(updateEmployee.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || i18n.t('hrmUi.Failed to update employee');
      })


      .addCase(fetchEmployeeById.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(
        fetchEmployeeById.fulfilled,
        (state, action: PayloadAction<EmployeeListResponse>) => {
          state.loading = false;
          state.employee = action.payload;
        }
      )
      .addCase(fetchEmployeeById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || i18n.t('hrmUi.Failed to fetch employees');
      })

      /* ===== Employee Settings ===== */
      .addCase(fetchEmployeeSettings.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(
        fetchEmployeeSettings.fulfilled,
        (state, action: PayloadAction<EmployeeSettingsResponse>) => {
          state.loading = false;
          state.employeeSettings = action.payload;
        }
      )
      .addCase(fetchEmployeeSettings.rejected, (state, action) => {
        state.loading = false;
        state.error =
          action.payload || i18n.t('hrmUi.Failed to fetch employee settings');
      })

      /* ===== Employee Dropdown ===== */
      .addCase(getEmployeesDDL.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(
        getEmployeesDDL.fulfilled,
        (state, action: PayloadAction<EmployeeDDL[]>) => {
          state.loading = false;
          state.employeeDDL = action.payload;
        }
      )
      .addCase(getEmployeesDDL.rejected, (state, action) => {
        state.loading = false;
        state.error =
          action.payload?.message || i18n.t('hrmUi.Failed to fetch employees');
      })

      /* ===== Store Employee ===== */
      .addCase(storeEmployee.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.message = null;
      })
      .addCase(storeEmployee.fulfilled, (state, action) => {
        state.loading = false;
        state.message = action.payload.message || i18n.t('hrmUi.Employee saved successfully');
      })
      .addCase(storeEmployee.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || i18n.t('hrmUi.Failed to save employee');
      });
  },
});

/* ================= EXPORTS (LIKE installmentSlice) ================= */

export const { setLoading, setMessage, clearEmployees } =
  employeeSlice.actions;

export default employeeSlice.reducer;
