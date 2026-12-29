import React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { hasAllPermissions, hasAnyPermission, Permission } from "../Sidebar/permissionUtils";

type Props = {
  permissions: Permission[] | undefined | null;
  anyOf?: string[];
  allOf?: string[];
  redirectTo?: string;
  loading?: boolean;
  /** Super Admin / Administrator only, by role (settings `is_administrator`). */
  administratorOnly?: boolean;
};

const RequirePermission: React.FC<Props> = ({
  permissions,
  anyOf,
  allOf,
  redirectTo = "/no-access",
  loading = false,
  administratorOnly = false,
}) => {
  const location = useLocation();
  const isAdministrator = useSelector((s: any) => Boolean(s.settings?.data?.is_administrator));
  const hasResolvedPermissions = Array.isArray(permissions) && permissions.length > 0;

  // Keep the current route visible during background settings refreshes.
  if (loading && !hasResolvedPermissions) return null;

  const okAny = anyOf ? hasAnyPermission(permissions, anyOf) : true;
  const okAll = allOf ? hasAllPermissions(permissions, allOf) : true;
  const isAllowed = okAny && okAll && (!administratorOnly || isAdministrator);

  if (!isAllowed) {
    return <Navigate to={redirectTo} replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
};

export default RequirePermission;
