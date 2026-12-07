import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import httpService from "../../services/httpService";
import i18n from "../../../i18n";
import {
  API_DDL_ROLE_LIST_URL,
  API_GET_PERMISSIONS_URL,
  API_GET_PERMISSION_GROUPS_URL,
  API_PERMISSION_STORE_URL,
  API_PERMISSION_UPDATE_URL,
  API_GET_ROLES_URL,
  API_OWNER_ROLE_GROUP_URL,
  API_OWNER_ROLE_GROUP_SYNC_URL,
  API_GET_SELECTED_PERMISSIONS_URL,
  API_ROLE_STORE_URL,
  API_UPDATE_ROLE_PERMISSIONS_URL,
} from "../../services/apiRoutes";

// ------------------ Interfaces -------------------
interface Role {
  id: number;
  name: string;
  // add more if needed
}

interface Permission {
  id: number;
  name: string;
  // add more if needed
}

interface RoleState {
  loading: boolean;
  roles: Role[];
  permissions: Permission[];
  selectedPermissions: number[]; // Assuming selected permission IDs
  permissionGroups: any;
  ownerRoleGroup: any;
  storeRole: any; // You can define a type if needed
  storePermission: any; // You can define a type if needed
  updatePermission: any; // You can define a type if needed
  error: string | null;
  // The newest getSelectedPermissions request; an older one landing late is dropped.
  selectedPermissionsRequestId?: string;
}

interface ErrorResponse {
  message: string;
}

interface UpdateRolePermissionsParams {
  roleId: string | number;
  selectedPermissions: number[];
}

const extractRoleCollection = (payload: any): any[] => {
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload)) return payload;
  return [];
};

const normalizeRolesPayload = (roles: any[]) => {
  const normalized = roles
    .map((role: any) => ({
      id: role?.id ?? role?.value ?? role?.role_id ?? null,
      name: role?.name ?? role?.label ?? role?.title ?? '',
      can_edit_permissions: role?.can_edit_permissions,
      is_plan_role: role?.is_plan_role,
      role_source: role?.role_source,
      subscription_plan_id: role?.subscription_plan_id ?? null,
      role_group_code: role?.role_group_code ?? null,
      is_company_owned_role: role?.is_company_owned_role ?? false,
      company_id: role?.company_id ?? null,
      team_id: role?.team_id ?? null,
    }))
    .filter((role: any) => role.id !== null && String(role.name || '').trim() !== '')
    .filter((role: any, index: number, arr: any[]) => {
      return index === arr.findIndex((item: any) => {
        if (item.id === role.id) return true;
        return String(item.name).trim().toLowerCase() === String(role.name).trim().toLowerCase();
      });
    });

  return {
    success: true,
    data: {
      data: normalized,
    },
  };
};

// ------------------ Initial State -------------------
const initialState: RoleState = {
  loading: false,
  roles: [],
  permissions: [],
  selectedPermissions: [],
  permissionGroups: [],
  ownerRoleGroup: null,
  storeRole: {},
  storePermission: {},
  updatePermission: {},
  error: null,
};

// ------------------ Thunks -------------------
export const getRoles = createAsyncThunk<Role[], void, { rejectValue: ErrorResponse }>("getRoles/fetch", async (_, { rejectWithValue }) => {
    try {
      const [ddlResponse, roleResponse] = await Promise.all([
        httpService.get(API_DDL_ROLE_LIST_URL),
        httpService.get(API_GET_ROLES_URL),
      ]);

      const ddlRoles = extractRoleCollection(ddlResponse?.data);
      const allRoles = extractRoleCollection(roleResponse?.data);
      const mergedRoles = [...ddlRoles, ...allRoles];

      return normalizeRolesPayload(mergedRoles) as any;
    } catch {
      return rejectWithValue({ message: i18n.t('adminUi.roles.authFailed') });
    }
  }
);

export const getPermissions = createAsyncThunk<Permission[], void, { rejectValue: ErrorResponse }>("getPermissions/fetch",async (_, { rejectWithValue }) => {
    try {
      const { data } = await httpService.get(API_GET_PERMISSIONS_URL);
      return data;
    } catch {
      return rejectWithValue({ message: i18n.t('adminUi.roles.authFailed') });
    }
  }
);

export const getPermissionGroups = createAsyncThunk<any, void, { rejectValue: ErrorResponse }>("getPermissionGroups/fetch", async (_, { rejectWithValue }) => {
    try {
      const { data } = await httpService.get(API_GET_PERMISSION_GROUPS_URL);
      return data;
    } catch {
      return rejectWithValue({ message: i18n.t('adminUi.roles.authFailed') });
    }
  }
);

export const storePermission = createAsyncThunk<any, any, { rejectValue: ErrorResponse }>("storePermission/fetch", async (formData, { rejectWithValue }) => {
    try {
      const response = await httpService.post(API_PERMISSION_STORE_URL, formData);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data || { message: i18n.t('adminUi.roles.somethingWrong') });
    }
  }
);

export const updatePermission = createAsyncThunk<any, { id: number | string; name: string; group_name: string }, { rejectValue: ErrorResponse }>("updatePermission/fetch", async ({ id, name, group_name }, { rejectWithValue }) => {
    try {
      const response = await httpService.put(`${API_PERMISSION_UPDATE_URL}/${id}`, { name, group_name });
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data || { message: i18n.t('adminUi.roles.somethingWrong') });
    }
  }
);

export const getSelectedPermissions = createAsyncThunk<number[], number | string, { rejectValue: ErrorResponse }>("getRoleSelectedPermissions/fetch",async (roleId, { rejectWithValue }) => {
    try {
      const { data } = await httpService.get(`${API_GET_SELECTED_PERMISSIONS_URL}/${roleId}`);
      return data;
    } catch {
      return rejectWithValue({ message: i18n.t('adminUi.roles.authFailed') });
    }
  }
);

export const updateRolePermissions = createAsyncThunk<any, UpdateRolePermissionsParams, { rejectValue: ErrorResponse }>("updateRolePermissions/fetch", async ({ roleId, selectedPermissions }, { rejectWithValue }) => {
    try {
      const response = await httpService.put(`${API_UPDATE_ROLE_PERMISSIONS_URL}/${roleId}`, selectedPermissions);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data || { message: i18n.t('adminUi.roles.somethingWrong') });
    }
  }
);

export const storeRole = createAsyncThunk<any, any, { rejectValue: ErrorResponse }>("storeRole/fetch",async (formData, { rejectWithValue }) => {
    try {
      const response = await httpService.post(API_ROLE_STORE_URL, formData);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data || { message: i18n.t('adminUi.roles.somethingWrong') });
    }
  }
);

export const getOwnerRoleGroup = createAsyncThunk<any, void, { rejectValue: ErrorResponse }>(
  "ownerRoleGroup/fetch",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await httpService.get(API_OWNER_ROLE_GROUP_URL);
      return data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data || { message: i18n.t('adminUi.roles.somethingWrong') });
    }
  }
);

export const updateOwnerRoleGroup = createAsyncThunk<any, number[], { rejectValue: ErrorResponse }>(
  "ownerRoleGroup/update",
  async (permissionIds, { rejectWithValue }) => {
    try {
      const response = await httpService.put(API_OWNER_ROLE_GROUP_URL, { permission_ids: permissionIds });
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data || { message: i18n.t('adminUi.roles.somethingWrong') });
    }
  }
);

export const syncOwnerRoleGroup = createAsyncThunk<any, void, { rejectValue: ErrorResponse }>(
  "ownerRoleGroup/sync",
  async (_, { rejectWithValue }) => {
    try {
      const response = await httpService.post(API_OWNER_ROLE_GROUP_SYNC_URL);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data || { message: i18n.t('adminUi.roles.somethingWrong') });
    }
  }
);

// ------------------ Slice -------------------
const userManagementSlice = createSlice({
  name: "rolesProperties",
  initialState,
  reducers: {
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // getRoles
      .addCase(getRoles.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getRoles.fulfilled, (state, action) => {
        state.loading = false;
        state.roles = action.payload;
      })
      .addCase(getRoles.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || i18n.t('adminUi.roles.somethingWrong');
      })

      // getPermissions
      .addCase(getPermissions.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getPermissions.fulfilled, (state, action) => {
        state.loading = false;
        state.permissions = action.payload;
      })
      .addCase(getPermissions.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || i18n.t('adminUi.roles.somethingWrong');
      })

      // getPermissionGroups
      .addCase(getPermissionGroups.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getPermissionGroups.fulfilled, (state, action) => {
        state.loading = false;
        state.permissionGroups = action.payload;
      })
      .addCase(getPermissionGroups.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || i18n.t('adminUi.roles.somethingWrong');
      })

      // storePermission
      .addCase(storePermission.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(storePermission.fulfilled, (state, action) => {
        state.loading = false;
        state.storePermission = action.payload;
      })
      .addCase(storePermission.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || i18n.t('adminUi.roles.somethingWrong');
      })

      // updatePermission
      .addCase(updatePermission.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updatePermission.fulfilled, (state, action) => {
        state.loading = false;
        state.storePermission = action.payload;
      })
      .addCase(updatePermission.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || i18n.t('adminUi.roles.somethingWrong');
      })

      // getSelectedPermissions
      .addCase(getSelectedPermissions.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.selectedPermissionsRequestId = action.meta.requestId;
      })
      .addCase(getSelectedPermissions.fulfilled, (state, action) => {
        // Switching roles fast puts two requests in flight. Role Update sends
        // the whole set, so the previous role's late answer must never be
        // shown as the current role's.
        if (action.meta.requestId !== state.selectedPermissionsRequestId) return;
        state.loading = false;
        state.selectedPermissions = action.payload;
      })
      .addCase(getSelectedPermissions.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || i18n.t('adminUi.roles.somethingWrong');
      })

      // owner role group
      .addCase(getOwnerRoleGroup.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getOwnerRoleGroup.fulfilled, (state, action) => {
        state.loading = false;
        state.ownerRoleGroup = action.payload;
      })
      .addCase(getOwnerRoleGroup.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || i18n.t('adminUi.roles.somethingWrong');
      })
      .addCase(updateOwnerRoleGroup.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateOwnerRoleGroup.fulfilled, (state, action) => {
        state.loading = false;
        state.updatePermission = action.payload;
        state.ownerRoleGroup = action.payload;
      })
      .addCase(updateOwnerRoleGroup.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || i18n.t('adminUi.roles.somethingWrong');
      })
      .addCase(syncOwnerRoleGroup.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(syncOwnerRoleGroup.fulfilled, (state, action) => {
        state.loading = false;
        state.updatePermission = action.payload;
        state.ownerRoleGroup = action.payload;
      })
      .addCase(syncOwnerRoleGroup.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || i18n.t('adminUi.roles.somethingWrong');
      })

      // updateRolePermissions
      .addCase(updateRolePermissions.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateRolePermissions.fulfilled, (state, action) => {
        state.loading = false;
        state.updatePermission = action.payload;
      })
      .addCase(updateRolePermissions.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || i18n.t('adminUi.roles.somethingWrong');
      })

      // storeRole
      .addCase(storeRole.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(storeRole.fulfilled, (state, action) => {
        state.loading = false;
        state.storeRole = action.payload;
      })
      .addCase(storeRole.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || i18n.t('adminUi.roles.somethingWrong');
      });
  },
});

export const { setLoading } = userManagementSlice.actions;
export default userManagementSlice.reducer;
