import React, { useState } from 'react';
import ReModal from '@/components/ui/ReModal';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

const MAX_IMPORT_CHARS = 10_000;
const IMPORT_TYPES = ['noun', 'verb', 'adjective', 'adverb', 'phrase', 'idiom', 'preposition', 'other'];

interface WordImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (rawWords: string, defaultType?: string) => Promise<void>;
  isLoading?: boolean;
}

export const WordImportModal: React.FC<WordImportModalProps> = ({
  isOpen,
  onClose,
  onImport,
  isLoading = false,
}) => {
  const [batchData, setBatchData] = useState('');
  const [defaultType, setDefaultType] = useState('noun');
  const isOverLimit = batchData.length > MAX_IMPORT_CHARS;

  const handleImport = async () => {
    if (!batchData.trim() || isOverLimit) return;
    try {
      await onImport(batchData, defaultType);
      setBatchData('');
      onClose();
    } catch {
      // Keep modal open on error so admin can inspect/retry
    }
  };

  return (
    <ReModal
      isOpen={isOpen}
      onClose={onClose}
      title="Batch Word Import"
      description="Imported entries are queued with PENDING moderation status until reviewed."
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleImport} disabled={isLoading || !batchData.trim() || isOverLimit}>
            {isLoading ? 'Importing...' : 'Start Import'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="word-import-type" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Default Lexical Type
          </label>
          <select
            id="word-import-type"
            value={defaultType}
            onChange={(e) => setDefaultType(e.target.value)}
            className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground capitalize outline-none focus:border-ring focus:ring-2 focus:ring-ring/40"
          >
            {IMPORT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="word-import-raw" className="font-semibold text-muted-foreground uppercase tracking-wider">
              Raw Words (Comma or Newline Separated)
            </label>
            <span className={`font-mono text-[11px] ${isOverLimit ? 'text-destructive font-semibold' : 'text-muted-foreground'}`}>
              {batchData.length.toLocaleString()} / {MAX_IMPORT_CHARS.toLocaleString()}
            </span>
          </div>
          <Textarea
            id="word-import-raw"
            placeholder="e.g. ephemeral, serendipity, pragmatic..."
            value={batchData}
            onChange={(e) => setBatchData(e.target.value)}
            className="min-h-35 rounded-lg p-3 font-mono text-xs text-foreground bg-background"
          />
          <p className="text-[11px] text-muted-foreground">
            All imported entries start in <strong className="text-amber-600 dark:text-amber-400">PENDING</strong> status for moderation review.
          </p>
        </div>
      </div>
    </ReModal>
  );
};

export default WordImportModal;

