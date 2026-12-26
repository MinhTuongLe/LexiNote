import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  useGetWordsQuery,
  useCreateWordMutation,
  useDeleteWordMutation,
  useUpdateWordMutation,
  useTransferWordOwnershipMutation,
  useAddWordRelationMutation,
  useDeleteWordRelationMutation,
  useImportWordsMutation,
  useResetWordSrsMutation,
  useGetDistinctWordTypesQuery,
} from '@/store/api/wordsApi';

export type WordModerationFilter = 'ALL' | 'APPROVED' | 'PENDING' | 'NEEDS_EDIT' | 'REJECTED';

export function useWords() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawOwnerId = searchParams.get('ownerId');
  const parsedOwnerId = rawOwnerId ? Number(rawOwnerId) : NaN;
  const ownerIdParam = Number.isInteger(parsedOwnerId) && parsedOwnerId > 0 ? parsedOwnerId : undefined;
  const urlSearch = searchParams.get('search') || '';

  const [search, setSearch] = useState(urlSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(urlSearch);
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);
  const [page, setPage] = useState(1);
  const [limit, setLimitState] = useState(20);
  const [filter, setFilterState] = useState('all');
  const [moderationStatus, setModerationStatusState] = useState<WordModerationFilter>('ALL');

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

  const { data: distinctTypes = [] } = useGetDistinctWordTypesQuery();

  const { data, isLoading, isError, error, refetch } = useGetWordsQuery({
    page,
    limit,
    search: debouncedSearch || undefined,
    type: filter.toLowerCase() === 'all' ? undefined : filter.toLowerCase(),
    ownerId: ownerIdParam,
    moderationStatus: moderationStatus === 'ALL' ? undefined : moderationStatus,
  });

  const [createWord] = useCreateWordMutation();
  const [deleteWord] = useDeleteWordMutation();
  const [updateWord] = useUpdateWordMutation();
  const [transferOwnership] = useTransferWordOwnershipMutation();
  const [addRelation] = useAddWordRelationMutation();
  const [deleteRelation] = useDeleteWordRelationMutation();
  const [importWordsApi, { isLoading: isImporting }] = useImportWordsMutation();
  const [resetWordSrs] = useResetWordSrsMutation();

  const words = data?.data || [];
  const meta = data?.meta || { totalPages: 1, total: 0 };

  const defaultTypes = ['all', 'noun', 'verb', 'adjective', 'adverb'];
  const allAvailableTypes = Array.from(
    new Set(['all', ...defaultTypes.slice(1), ...distinctTypes.map((t) => t.toLowerCase())])
  );

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleFilterChange = (nextType: string) => {
    setFilterState(nextType);
    setPage(1);
  };

  const handleModerationFilterChange = (nextStatus: WordModerationFilter) => {
    setModerationStatusState(nextStatus);
    setPage(1);
  };

  const handleLimitChange = (nextLimit: number) => {
    setLimitState(nextLimit);
    setPage(1);
  };

  const handleOwnerChange = (newOwnerId?: number) => {
    setPage(1);
    const nextParams = new URLSearchParams(searchParams);
    if (newOwnerId) {
      nextParams.set('ownerId', String(newOwnerId));
    } else {
      nextParams.delete('ownerId');
    }
    setSearchParams(nextParams);
  };

  const handleCreateWord = async (payload: {
    word: string;
    meaningVi: string;
    type?: string;
    example?: string;
    phonetic?: string;
    audioUrl?: string;
    ownerId?: number;
  }) => {
    return createWord(payload).unwrap();
  };

  const handleDelete = async (id: number) => {
    return deleteWord(id).unwrap();
  };

  const handleUpdate = async (
    id: number,
    payload: {
      word?: string;
      meaningVi?: string;
      type?: string;
      example?: string;
      phonetic?: string;
      audioUrl?: string;
    }
  ) => {
    return updateWord({ id, data: payload }).unwrap();
  };

  const handleTransferOwnership = async (id: number, newOwnerId: number) => {
    return transferOwnership({ id, newOwnerId }).unwrap();
  };

  const handleAddRelation = async (wordId: number, type: string, value: string) => {
    return addRelation({ wordId, type, value }).unwrap();
  };

  const handleDeleteRelation = async (relationId: number) => {
    return deleteRelation(relationId).unwrap();
  };

  const handleResetSrs = async (wordId: number) => {
    return resetWordSrs(wordId).unwrap();
  };

  const handleBatchImport = async (rawWords: string, type?: string) => {
    return importWordsApi({ rawWords, ...(type ? { type } : {}) }).unwrap();
  };

  return {
    words,
    isLoading,
    isError,
    error,
    refetch,
    isImporting,
    search,
    debouncedSearch,
    setSearch: handleSearchChange,
    filter,
    setFilter: handleFilterChange,
    type: filter,
    setType: handleFilterChange,
    moderationStatus,
    setModerationStatus: handleModerationFilterChange,
    availableTypes: allAvailableTypes,
    ownerId: ownerIdParam,
    setOwnerId: handleOwnerChange,
    page,
    setPage,
    limit,
    setLimit: handleLimitChange,
    totalPages: meta.totalPages,
    totalWords: meta.total,
    handleCreateWord,
    handleDelete,
    handleUpdate,
    handleUpdateWord: handleUpdate,
    handleTransferOwnership,
    handleAddRelation,
    handleDeleteRelation,
    handleResetWordSrs: handleResetSrs,
    handleBatchImport,
  };
}
