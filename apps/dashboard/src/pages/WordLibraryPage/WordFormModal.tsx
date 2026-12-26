import React, { useState } from 'react';
import ReModal from '@/components/ui/ReModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { Word } from '@/store/api/wordsApi';

export interface WordFormValues {
  word: string;
  meaningVi: string;
  type: string;
  example: string;
  phonetic?: string;
  audioUrl?: string;
}

interface WordFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: WordFormValues) => Promise<void>;
  word: Word | null;
  availableTypes?: string[];
  isLoading?: boolean;
}

const DEFAULT_TYPES = ['noun', 'verb', 'adjective', 'adverb', 'phrase', 'idiom', 'preposition', 'other'];

export const WordFormModal: React.FC<WordFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  word,
  availableTypes,
  isLoading = false,
}) => {
  const isEditing = Boolean(word);
  const [wordText, setWordText] = useState(word?.word || '');
  const [type, setType] = useState(word?.type || 'noun');
  const [meaningVi, setMeaningVi] = useState(word?.meaningVi || '');
  const [example, setExample] = useState(word?.example || '');
  const [phonetic, setPhonetic] = useState(word?.phonetic || '');
  const [audioUrl, setAudioUrl] = useState(word?.audioUrl || '');

  const [prevWord, setPrevWord] = useState(word);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);

  if (word !== prevWord || isOpen !== prevIsOpen) {
    setPrevWord(word);
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setWordText(word?.word || '');
      setType(word?.type || 'noun');
      setMeaningVi(word?.meaningVi || '');
      setExample(word?.example || '');
      setPhonetic(word?.phonetic || '');
      setAudioUrl(word?.audioUrl || '');
    }
  }

  const typeOptions = Array.from(
    new Set([
      ...DEFAULT_TYPES,
      ...(availableTypes || []).filter((t) => t !== 'all'),
      ...(word?.type ? [word.type] : []),
    ])
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wordText.trim() || !meaningVi.trim()) return;
    try {
      await onSubmit({
        word: wordText.trim(),
        type: type.trim() || 'noun',
        meaningVi: meaningVi.trim(),
        example: example.trim(),
        phonetic: isEditing ? phonetic.trim() : phonetic.trim() || undefined,
        audioUrl: isEditing ? audioUrl.trim() : audioUrl.trim() || undefined,
      });
      onClose();
    } catch {
      // Keep modal open when API call fails
    }
  };

  return (
    <ReModal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Word: ${word?.word?.toUpperCase() || ''}` : 'Add Vocabulary Entry'}
      description={
        isEditing
          ? 'Modify spelling, lexical type, definition, IPA phonetic spelling, audio URL, and example sentence.'
          : 'Create a complete curated vocabulary entry directly in the active repository.'
      }
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="word-form-modal"
            size="sm"
            disabled={isLoading || !wordText.trim() || !meaningVi.trim()}
          >
            {isLoading ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Word'}
          </Button>
        </>
      }
    >
      <form id="word-form-modal" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              English Word <span className="text-destructive">*</span>
            </label>
            <Input
              placeholder="e.g. serendipity"
              value={wordText}
              onChange={(e) => setWordText(e.target.value)}
              className="h-10 font-medium text-foreground bg-background"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Lexical Category (Type)
            </label>
            <select
              aria-label="Lexical category"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-xs font-medium text-foreground capitalize outline-none focus:border-ring focus:ring-2 focus:ring-ring/40"
            >
              {typeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Semantic Meaning (VI) <span className="text-destructive">*</span>
          </label>
          <Input
            placeholder="e.g. sự tình cờ may mắn"
            value={meaningVi}
            onChange={(e) => setMeaningVi(e.target.value)}
            className="h-10 font-medium text-foreground bg-background"
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Phonetic IPA (Pronunciation)
            </label>
            <Input
              placeholder="e.g. /ˌser.ənˈdɪp.ə.ti/"
              value={phonetic}
              onChange={(e) => setPhonetic(e.target.value)}
              className="h-10 font-mono text-xs text-foreground bg-background"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Audio Pronunciation URL
            </label>
            <Input
              placeholder="e.g. https://.../audio.mp3"
              value={audioUrl}
              onChange={(e) => setAudioUrl(e.target.value)}
              className="h-10 font-mono text-xs text-foreground bg-background"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Example Sentence
          </label>
          <Textarea
            value={example}
            onChange={(e) => setExample(e.target.value)}
            placeholder="e.g. She found the book by pure serendipity."
            className="min-h-22.5 rounded-lg p-3 text-xs font-medium text-foreground bg-background"
          />
        </div>
      </form>
    </ReModal>
  );
};

export default WordFormModal;

