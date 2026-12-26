import React, { useEffect, useState } from 'react';
import ReModal from '@/components/ui/ReModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { UserCheck, Search, Check } from 'lucide-react';
import type { Word } from '@/store/api/wordsApi';
import { useGetUsersQuery } from '@/store/api/usersApi';

interface TransferOwnershipModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (newOwnerId: number) => Promise<void>;
  word?: Word | null;
  isLoading?: boolean;
}

export const TransferOwnershipModal: React.FC<TransferOwnershipModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  word,
  isLoading = false,
}) => {
  const [userSearch, setUserSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);

  const [prevWord, setPrevWord] = useState(word);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);

  if (word !== prevWord || isOpen !== prevIsOpen) {
    setPrevWord(word);
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setUserSearch('');
      setDebouncedSearch('');
      setSelectedUserId(null);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(userSearch.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [userSearch]);

  const { data: usersData, isFetching: isSearchingUsers } = useGetUsersQuery(
    { search: debouncedSearch || undefined, limit: 10, page: 1 },
    { skip: !isOpen }
  );

  const candidateUsers = (usersData?.data || []).filter((u) => u.id !== word?.ownerId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || selectedUserId <= 0) return;
    try {
      await onConfirm(selectedUserId);
      onClose();
    } catch {
      // Keep modal open when API returns error (e.g. 409 Conflict)
    }
  };

  return (
    <ReModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Transfer Ownership: ${word?.word?.toUpperCase() || ''}`}
      description={`Reassign word ownership from ${word?.owner?.fullName || `User #${word?.ownerId}`} to another user.`}
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="transfer-ownership-form"
            size="sm"
            disabled={isLoading || !selectedUserId}
          >
            {isLoading ? 'Transferring...' : 'Transfer Ownership'}
          </Button>
        </>
      }
    >
      <form id="transfer-ownership-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-3 p-3 text-xs text-primary bg-primary/10 rounded-lg border border-primary/20">
          <UserCheck className="h-4 w-4 shrink-0" />
          <span>The word and its study reviews will be transferred to the selected user&apos;s vocabulary library.</span>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Search & Select New Owner <span className="text-destructive">*</span>
          </label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
            <Input
              placeholder="Search user by name or email..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              className="pl-9 h-9 text-xs bg-background"
              autoFocus
            />
          </div>

          <div className="max-h-52 overflow-y-auto rounded-lg border border-border divide-y divide-border/60 bg-background">
            {isSearchingUsers ? (
              <p className="p-3 text-xs text-muted-foreground text-center">Searching users...</p>
            ) : candidateUsers.length === 0 ? (
              <p className="p-3 text-xs text-muted-foreground text-center">No matching users found.</p>
            ) : (
              candidateUsers.map((candidate) => {
                const isSelected = selectedUserId === candidate.id;
                return (
                  <button
                    key={candidate.id}
                    type="button"
                    onClick={() => setSelectedUserId(candidate.id)}
                    className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                      isSelected ? 'bg-primary/10 text-primary' : 'hover:bg-muted/50 text-foreground'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{candidate.fullName}</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {candidate.email} · ID #{candidate.id}
                      </p>
                    </div>
                    {isSelected && <Check size={15} className="text-primary shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </form>
    </ReModal>
  );
};

export default TransferOwnershipModal;
