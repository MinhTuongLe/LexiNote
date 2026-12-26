import {
  useGetUsersQuery,
  useToggleUserStatusMutation,
  useToggleEmailVerifiedMutation,
  useCreateUserMutation,
  useUpdateUserMutation,
  useDeleteUserMutation,
  useUpdateUserRoleMutation,
  useBanUserMutation,
  useUnbanUserMutation,
} from '@/store/api/usersApi';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

export interface CreateUserData {
  fullName: string;
  email: string;
  password?: string;
  role?: 'ADMIN' | 'MEMBER';
}

export interface UpdateUserData {
  fullName?: string;
  email?: string;
}

export interface DashboardUserItem {
  id: number;
  email: string;
  fullName: string;
  avatar?: string | null;
  isActive: boolean;
  isEmailVerified: boolean;
  createdAt: number | string;
  wordCount?: number;
  role?: string;
  status?: string;
  banReason?: string | null;
}

export type UserStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE' | 'BANNED';
export type UserRoleFilter = 'ALL' | 'ADMIN' | 'MEMBER';
export type UserVerifiedFilter = 'ALL' | 'VERIFIED' | 'UNVERIFIED';
export type UserSortOption = 'createdAt:desc' | 'createdAt:asc' | 'fullName:asc' | 'wordCount:desc';

export function useUsers() {
  const [searchParams] = useSearchParams();
  const urlSearch = searchParams.get('search') || '';

  const [search, setSearch] = useState(urlSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(urlSearch);
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [status, setStatusState] = useState<UserStatusFilter>('ALL');
  const [role, setRoleState] = useState<UserRoleFilter>('ALL');
  const [verified, setVerifiedState] = useState<UserVerifiedFilter>('ALL');
  const [sortOption, setSortOptionState] = useState<UserSortOption>('createdAt:desc');

  if (urlSearch !== prevUrlSearch) {
    setPrevUrlSearch(urlSearch);
    setSearch(urlSearch);
    setDebouncedSearch(urlSearch);
    setPage(1);
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const [sortBy, sortOrder] = sortOption.split(':') as ['createdAt' | 'fullName' | 'wordCount', 'asc' | 'desc'];

  const { data, isLoading, isError, error, refetch } = useGetUsersQuery({
    page,
    limit,
    search: debouncedSearch || undefined,
    status: status === 'ALL' ? undefined : (status.toLowerCase() as 'active' | 'inactive' | 'banned'),
    role: role === 'ALL' ? undefined : role,
    isEmailVerified: verified === 'ALL' ? undefined : verified === 'VERIFIED',
    sortBy,
    sortOrder,
  });

  const [toggleStatus] = useToggleUserStatusMutation();
  const [toggleVerify] = useToggleEmailVerifiedMutation();
  const [createUser] = useCreateUserMutation();
  const [updateUser] = useUpdateUserMutation();
  const [deleteUser] = useDeleteUserMutation();
  const [updateUserRole, { isLoading: isUpdatingRole }] = useUpdateUserRoleMutation();
  const [banUser] = useBanUserMutation();
  const [unbanUser] = useUnbanUserMutation();

  const users: DashboardUserItem[] = data?.data || [];
  const totalPages = data?.meta?.totalPages || 1;
  const totalUsers = data?.meta?.total || 0;

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const setStatus = (next: UserStatusFilter) => {
    setStatusState(next);
    setPage(1);
  };

  const setRole = (next: UserRoleFilter) => {
    setRoleState(next);
    setPage(1);
  };

  const setVerified = (next: UserVerifiedFilter) => {
    setVerifiedState(next);
    setPage(1);
  };

  const setSortOption = (next: UserSortOption) => {
    setSortOptionState(next);
    setPage(1);
  };

  const handleLimitChange = (nextLimit: number) => {
    setLimit(nextLimit);
    setPage(1);
  };

  const handleToggleStatus = async (id: number) => {
    return toggleStatus(id).unwrap();
  };

  const handleToggleVerify = async (id: number) => {
    return toggleVerify(id).unwrap();
  };

  const handleCreateUser = async (userData: CreateUserData) => {
    return createUser(userData).unwrap();
  };

  const handleUpdateUser = async (id: number, userData: UpdateUserData) => {
    return updateUser({ id, data: userData }).unwrap();
  };

  const handleDeleteUser = async (id: number) => {
    return deleteUser(id).unwrap();
  };

  const handleUpdateRole = async (id: number, nextRole: 'ADMIN' | 'MEMBER') => {
    return updateUserRole({ id, role: nextRole }).unwrap();
  };

  const handleBanUser = async (id: number, reason: string) => {
    return banUser({ id, reason }).unwrap();
  };

  const handleUnbanUser = async (id: number) => {
    return unbanUser(id).unwrap();
  };

  const formatDate = (epoch: number | string | undefined | null) => {
    if (!epoch) return 'N/A';
    return new Date(Number(epoch)).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return {
    users,
    isLoading,
    isError,
    error,
    refetch,
    isUpdatingRole,
    search,
    debouncedSearch,
    setSearch: handleSearchChange,
    page,
    setPage,
    limit,
    setLimit: handleLimitChange,
    status,
    setStatus,
    role,
    setRole,
    verified,
    setVerified,
    sortOption,
    setSortOption,
    totalPages,
    totalUsers,
    handleToggleStatus,
    handleToggleVerify,
    handleCreateUser,
    handleUpdateUser,
    handleDeleteUser,
    handleUpdateRole,
    handleBanUser,
    handleUnbanUser,
    formatDate,
  };
}
