import React, { useEffect, useState } from 'react';
import SelectOption from '../../utils/utils-functions/SelectOption';
import { Button, ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import { useDispatch, useSelector } from 'react-redux';
import { formatMobile, useMobileFormat } from '../../utils/utils-functions/mobileFormat';
import { generateUserTemporaryPassword, getUser, toggleUserStatus } from './userSlice';
import Loader from '../../../common/Loader';
import { FiCheckSquare, FiKey, FiLock, FiMinus, FiPlus, FiUnlock } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';
import { Abbr } from '../../utils/others/useTooltip';
import LogoLoader from '../../../common/Loader/LogoLoader';
import httpService from '../../services/httpService';
import { API_USER_LIST_URL } from '../../services/apiRoutes';
import Pagination from '../../utils/utils-functions/Pagination';
import HelmetTitle from '../../utils/others/HelmetTitle';
import Table from '../../utils/others/Table';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import SearchInput from '../../utils/fields/SearchInput';
import routes from '../../services/appRoutes';
import { hasPermission } from '../../utils/permissionChecker';
import FormToggleField from '../../utils/utils-functions/FormToggleField';
import { RowAction, RowActions, rowActionsWidth } from '../../utils/fields/RowActions';

const UserList = () => {
  const { t } = useTranslation();
  const userList = useSelector((state) => state.users);
  const mobileFormat = useMobileFormat();
  const settings = useSelector((state: any) => state.settings);
  const subscription = useSelector((state: any) => state.subscription);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const userPermissions = settings?.data?.permissions || [];
  const canCreateUser =
    hasPermission(userPermissions, 'all.user.create') ||
    hasPermission(userPermissions, 'user.create') ||
    hasPermission(userPermissions, 'user.store') ||
    hasPermission(userPermissions, 'all.user.add');

  /**
   * ⚠️ WHO GETS THE WHOLE LIST. Without `all.user.view` this screen is one
   * company's people, which is what it has always been. With it, the toggle
   * below appears and the list can be widened to every company on the
   * platform. The server asks the same question again — and asks it of the
   * platform company first — so a tenant who somehow holds the permission
   * still sees only their own; this only decides whether the switch is worth
   * showing.
   */
  // Super Admin and Administrator only (owner, 29 Dec 2026): by role, as the
  // API decides it, on top of the permission.
  const canViewAllCompanies =
    hasPermission(userPermissions, 'all.user.view') && Boolean(settings?.data?.is_administrator);

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [tableData, setTableData] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [temporaryPasswordLoadingId, setTemporaryPasswordLoadingId] = useState<string | null>(null);
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);
  const [statusOverrides, setStatusOverrides] = useState<Record<string, number>>({});
  // Off, and the list is this company's people. On, it is one row per company,
  // opening into its branches and the people in each.
  const [allCompanies, setAllCompanies] = useState(false);
  const maxUsers = subscription?.current?.max_users;
  const currentUsers = Number(userList?.data?.total || 0);
  const userLimitReached = typeof maxUsers === 'number' && maxUsers > 0 && currentUsers >= maxUsers;

  // Every list request asks the same question, so it is asked in one place.
  const showEveryCompany = canViewAllCompanies && allCompanies;

  // One company open at a time.
  // readOnly: the API answered from another database (accounts-admin reading the
  // platform's companies), so these user ids are not this site's to act on.
  const [openCompany, setOpenCompany] = useState<{ id: number; users: any[]; readOnly: boolean } | null>(null);
  const [openingCompanyId, setOpeningCompanyId] = useState<number | null>(null);

  const toggleCompany = async (companyId: number) => {
    if (openCompany?.id === companyId) {
      setOpenCompany(null);
      return;
    }
    setOpeningCompanyId(companyId);
    try {
      // ponytail: 200 users per company in one go; page it when one outgrows that.
      const response = await httpService.get(
        `${API_USER_LIST_URL}?page=1&per_page=200&search=&company_id=${companyId}`,
      );
      setOpenCompany({
        id: companyId,
        users: response?.data?.data?.data?.data ?? [],
        readOnly: Boolean(response?.data?.data?.platform_view),
      });
    } catch {
      toast.error(t('uiLabel.Could not load that company'));
      setOpenCompany(null);
    } finally {
      setOpeningCompanyId(null);
    }
  };

  // The open company's people, under the branch each one works in.
  const openBranches = (openCompany?.users ?? []).reduce(
    (groups: Record<string, any[]>, user: any) => {
      (groups[user?.branch || '-'] ||= []).push(user);
      return groups;
    },
    {},
  );

  const handleSelectChange = (page: any) => {
    setPerPage(page.target.value);
    setPage(1);
    setCurrentPage(1);
    setTotalPages(Math.ceil(userList.data.total / page.target.value));
    setTableData(userList.data.data);
  };

  const handleSearchButton = () => {
    setCurrentPage(1);
    setPage(1);
    dispatch(getUser({ page: 1, perPage, search, ownersOnly: showEveryCompany })); // Use 'search' instead
  };

  useEffect(() => {
    dispatch(getUser({ page, perPage, search, ownersOnly: showEveryCompany }));
    if (userList?.data?.total) {
      setTotalPages(Math.ceil(userList?.data?.total / perPage));
      setTableData(userList.data.data);
    }
  }, [page, perPage, showEveryCompany, userList?.data?.total]);

  // A different page or list has different companies on it.
  useEffect(() => {
    setOpenCompany(null);
  }, [page, perPage, showEveryCompany]);

  useEffect(() => {
    setTableData(userList.data.data);
  }, [userList]);

  const handlePageChange = (page: any) => {
    setPerPage(perPage);
    setPage(page);
    setCurrentPage(page);
    setTotalPages(Math.ceil(userList.data.total / perPage));
    setTableData(userList.data.data);
  };

  const handleEditUser = (user_id: number | undefined) => {
    if (!user_id) {
      toast.error('Something is wrong');
      return;
    }
    navigate(`/user/user-edit/${user_id}`);
  }

  const handleGenerateTemporaryPassword = async (userId: string | undefined) => {
    if (!userId) {
      toast.error('Something is wrong');
      return;
    }

    setTemporaryPasswordLoadingId(userId);

    const response = await dispatch(generateUserTemporaryPassword(userId) as any);
    setTemporaryPasswordLoadingId(null);

    if (!response?.success) {
      toast.error(response?.error?.message || response?.message || 'Failed to generate temporary password.');
      return;
    }

    const payload = response?.data?.data;
    const temporaryPassword = payload?.temporary_password;
    if (!temporaryPassword) {
      toast.error('Temporary password was not returned by the server.');
      return;
    }

    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(temporaryPassword);
        toast.success('Temporary password copied.');
        return;
      }

      toast.success('Temporary password generated successfully.');
    } catch (error) {
      toast.success('Temporary password generated, but copy was blocked.');
    }
  };


  /**
   * A row the user just switched reads from the local override; every other row
   * reads from the server. Anything other than an explicit 0 counts as enabled,
   * so a row from an older API build that omits `status` stays usable.
   */
  const isUserEnabled = (row: any) => {
    const override = statusOverrides[row?.user_id];
    if (override !== undefined) return override === 1;
    return Number(row?.status ?? 1) !== 0;
  };

  /**
   * The switch waits for the server before it moves. An optimistic flip would
   * have to be undone on the refusals that actually happen here — disabling
   * your own account, or a user outside your company — and a switch that
   * snaps back is worse than one that takes a moment.
   */
  const handleToggleStatus = async (row: any) => {
    const userId = row?.user_id;
    if (!userId) {
      toast.error('Something is wrong');
      return;
    }

    const nextEnabled = !isUserEnabled(row);

    setStatusBusyId(userId);
    const response = await dispatch(toggleUserStatus(userId, nextEnabled) as any);
    setStatusBusyId(null);

    if (!response?.success) {
      toast.error(
        response?.error?.message || response?.message || 'Failed to change the user status.',
      );
      return;
    }

    setStatusOverrides((current) => ({ ...current, [userId]: nextEnabled ? 1 : 0 }));
    toast.success(nextEnabled ? 'User enabled. They can sign in.' : 'User disabled. They cannot sign in.');
  };

  const handleAddUser = () => {
    if (!canCreateUser) {
      toast.error('You are not authorized to create user.');
      return;
    }
    if (userLimitReached) {
      toast.error(`User limit reached (${currentUsers}/${maxUsers}).`);
      navigate('/no-access', {
        state: {
          from: routes.user_add,
          reason: 'subscription_quota',
          quota_type: 'users',
          quota_limit: maxUsers,
          current_usage: currentUsers,
        },
      });
      return;
    }
    navigate(routes.user_add);
  };

  const cleanRoleText = (value: any) =>
    String(value ?? '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const extractRoleNames = (value: any): string[] => {
    if (!value) return [];

    if (Array.isArray(value)) {
      return value
        .flatMap((item: any) =>
          extractRoleNames(typeof item === 'string' ? item : item?.name ?? item),
        )
        .filter(Boolean);
    }

    if (typeof value === 'object') {
      return extractRoleNames(value?.name ?? '');
    }

    const text = String(value);
    if (/<span[^>]*>/i.test(text)) {
      const matches = [...text.matchAll(/<span[^>]*>(.*?)<\/span>/gi)];
      return matches
        .map((m) => cleanRoleText(m[1]))
        .filter(Boolean);
    }

    return text
      .split(',')
      .map((item) => cleanRoleText(item))
      .filter(Boolean);
  };

  const getPrimaryRoleName = (row: any): string => {
    const fromRoleName = extractRoleNames(row?.role_name);
    if (fromRoleName.length > 0) return fromRoleName[0];

    const fromRole = extractRoleNames(row?.role);
    if (fromRole.length > 0) return fromRole[0];

    const fromRoles = extractRoleNames(row?.roles);
    if (fromRoles.length > 0) return fromRoles[fromRoles.length - 1];

    return '';
  };

  const columns = [
    {
      key: 'serial',
      header: '#',
      // Only as wide as its own heading; the table is table-fixed.
      width: '48px',
      headerClass: 'text-center',
      cellClass: 'text-center',
    },
    {
      key: 'name',
      header: 'User Name',
    },
    {
      key: 'branch',
      header: 'Working Branch',
    },
    {
      key: 'email',
      header: 'Email',
    },
    {
      key: 'phone',
      header: 'Mobile',
      // Its own column beside the email rather than tucked under it: this is
      // the list somebody opens when they need to reach one of these people.
      render: (row: any) => formatMobile(row?.phone, mobileFormat) || '-',
    },
    {
      key: 'role',
      header: 'Role',
      render: (row: any) => {
        // Every role the user holds; the primary alone hid a second role.
        const all = extractRoleNames(row?.roles);
        const names = all.length > 0 ? all : [getPrimaryRoleName(row)].filter(Boolean);
        if (names.length === 0) return <span>-</span>;
        return (
          <span className="inline-flex flex-wrap gap-1">
            {names.map((roleName) => (
              <span key={roleName} className="inline-flex items-center rounded-md border border-[rgb(var(--c-border))] bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-100">
                {roleName}
              </span>
            ))}
          </span>
        );
      },
    },
    {
      key: "action",
      header: "Action",
      width: rowActionsWidth(2),
      headerClass: "text-center",
      cellClass: "text-center",
      render: (row: any) => {
        const enabled = isUserEnabled(row);
        const isSelf = Number(row?.id) === Number(settings?.data?.user?.id);
        const busy = statusBusyId === row.user_id;

        return (
          <RowActions>
            {/* Sign-in on/off, as a line of the ⋮ list. Not on your own row: the
                server refuses it anyway, and an account that can lock itself out is a trap. */}
            {!isSelf && (
              <RowAction
                icon={enabled ? FiLock : FiUnlock}
                tone={enabled ? 'danger' : 'success'}
                title={enabled ? t('uiLabel.Disable sign-in') : t('uiLabel.Enable sign-in')}
                disabled={busy}
                onClick={() => handleToggleStatus(row)}
              />
            )}

            <RowAction kind="edit" title="Edit user" onClick={() => handleEditUser(row.user_id)} />

            {settings?.data?.user?.id === 1 && (
              <RowAction icon={FiKey} tone="primary" title={t('uiLabel.Temp Pass')} disabled={temporaryPasswordLoadingId === row.user_id} onClick={() => handleGenerateTemporaryPassword(row.user_id)} />
            )}
          </RowActions>
        );
      },
    },
  ];

  const companyColumns = [
    {
      key: 'expander',
      // + and the row number in one column: two of them took a fifth of the
      // table between them (owner, 29 Dec 2026).
      header: '#',
      width: '80px',
      headerClass: 'text-center',
      cellClass: 'text-center',
      render: (row: any, index: number) => {
        const companyId = Number(row?.company_id || 0);
        const isOpen = openCompany?.id === companyId;
        return (
          <div className="flex items-center justify-center gap-2">
            <Button
              type="button"
              title={t(isOpen ? 'uiLabel.Hide users' : 'uiLabel.Show users')}
              onClick={() => toggleCompany(companyId)}
              className="inline-flex h-6 w-6 items-center justify-center rounded border border-blue-500/40 text-blue-500 transition hover:border-blue-500 hover:bg-blue-500/10"
            >
              {openingCompanyId === companyId ? (
                <LogoLoader size={14} />
              ) : isOpen ? (
                <FiMinus className="h-4 w-4" />
              ) : (
                <FiPlus className="h-4 w-4" />
              )}
            </Button>
            <span className="min-w-4 text-left">{row?.serial ?? index + 1}</span>
          </div>
        );
      },
    },
    { key: 'company', header: 'Company' },
    {
      key: 'last_transaction_date',
      header: <Abbr short="LTD" full={t('uiLabel.Last Transaction Date')} />,
      headerClass: 'text-center',
      cellClass: 'text-center whitespace-nowrap',
      // yyyy-mm-dd from the server, shown day first.
      render: (row: any) =>
        row?.last_transaction_date
          ? String(row.last_transaction_date).split('-').reverse().join('/')
          : '-',
    },
    { key: 'name', header: t('uiLabel.Owner') },
    {
      key: 'phone',
      header: 'Mobile',
      render: (row: any) => formatMobile(row?.phone, mobileFormat) || '-',
    },
    {
      key: 'company_user_count',
      header: t('uiLabel.Users'),
      headerClass: 'text-center',
      cellClass: 'text-center',
    },
  ];
  // Inside a branch's own table the branch needs no column.
  // Read from another database (openCompany.readOnly): no row buttons either.
  const branchUserColumns = columns.filter(
    (column) => column.key !== 'branch' && !(openCompany?.readOnly && column.key === 'action'),
  );

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
        <HelmetTitle title={'User List'} screen="user-list" />
      </div>
      <div className="flex flex-wrap justify-between gap-2 mb-1">
        <div className="flex flex-wrap gap-2">
          <SelectOption onChange={handleSelectChange} />
          <div className='flex'>
            <SearchInput
              search={search}
              setSearchValue={setSearch}
              className="text-nowrap"
            />
            <ButtonLoading
              onClick={handleSearchButton}
              buttonLoading={buttonLoading}
              label="Search"
              className="whitespace-nowrap"
              icon={<FiCheckSquare />}
            />
          </div>

          {/* Shown only to a Super Admin or Administrator holding `all.user.view`. For everybody else
              there is no switch, because there is nothing behind it: the
              server would hand them their own company either way. */}
          {canViewAllCompanies && (
            <div className="flex h-8.5 items-center whitespace-nowrap">
              <FormToggleField
                label="All companies"
                checked={allCompanies}
                onChange={(checked) => {
                  setAllCompanies(checked);
                  setPage(1);
                  setCurrentPage(1);
                }}
                className=""
              />
            </div>
          )}
        </div>
        {canCreateUser && (
          <ButtonLoading
            onClick={handleAddUser}
            buttonLoading={false}
            label={userLimitReached ? `User Limit Full (${currentUsers}/${maxUsers})` : "Add User"}
            className="whitespace-nowrap"
            icon={<FiPlus />}
          />
        )}
      </div>

      <div className="relative overflow-x-auto overflow-y-hidden">
        {userList.isLoading == true ? <Loader /> : ''}
        <Table
          columns={showEveryCompany ? companyColumns : columns}
          data={userList?.data?.data}
          className=""
          renderRowExpansion={(row: any) =>
            showEveryCompany && openCompany?.id === Number(row?.company_id) ? (
              <div className="space-y-3 border-y border-blue-500/30 bg-gray-2 px-3 py-3 dark:bg-meta-4">
                {Object.entries(openBranches).map(([branch, users]) => (
                  <div key={branch}>
                    <h3 className="mb-1 text-sm font-semibold text-[rgb(var(--c-text))]">
                      {branch}
                      <span className="ml-2 text-xs font-normal text-[rgb(var(--c-text-muted))]">
                        {t('uiLabel.Users')}: {(users as any[]).length}
                      </span>
                    </h3>
                    <div className="overflow-x-auto rounded border border-[rgb(var(--c-border))]">
                      <Table
                        columns={branchUserColumns}
                        // Numbered afresh inside each branch.
                        data={(users as any[]).map((user, index) => ({ ...user, serial: index + 1 }))}
                        className=""
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : null
          }
        />

        {totalPages > 1 ? (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            handlePageChange={handlePageChange}
          />
        ) : (
          ''
        )}
      </div>

    </div>
  );
};

export default UserList;
