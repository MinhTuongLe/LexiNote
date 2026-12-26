import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import WordForm from './WordForm';
import * as wordLookup from '../utils/wordLookup';
import {
  setStoredAiApiKey,
  setStoredAiModel,
  setStoredAiProvider,
} from '../utils/aiSettings';

const mockAiLookupWord = vi.fn();

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (
      key: string,
      defaultOrOpts?: string | { defaultValue?: string; def?: string; provider?: string },
    ) => {
      if (typeof defaultOrOpts === 'string') return defaultOrOpts;
      if (defaultOrOpts?.defaultValue) {
        let out = defaultOrOpts.defaultValue;
        if (defaultOrOpts.def) out = out.replace('{{def}}', defaultOrOpts.def);
        if (defaultOrOpts.provider) out = out.replace('{{provider}}', defaultOrOpts.provider);
        return out;
      }
      return key;
    },
  }),
}));

vi.mock('../store/apiSlice', () => ({
  useGetSettingsQuery: () => ({ data: undefined }),
  useAiLookupWordMutation: () => [mockAiLookupWord, { isLoading: false }],
}));

describe('WordForm Smart Auto-fill', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('auto-fills meaning, phonetic, example, synonyms, antonyms, and audioUrl and submits them', async () => {
    vi.spyOn(wordLookup, 'lookupWordMetadata').mockResolvedValue({
      found: true,
      word: 'resilience',
      meaningVi: 'khả năng phục hồi',
      type: 'noun',
      phonetic: '/rɪˈzɪl.jəns/',
      audioUrl: 'https://audio.example/resilience.mp3',
      example: 'Resilience helps learners recover quickly.',
      synonyms: ['toughness', 'grit'],
      antonyms: ['fragility'],
      definitionEn: 'The capacity to recover quickly from difficulties.',
    });

    const onSubmit = vi.fn();
    render(<WordForm onSubmit={onSubmit} onCancel={vi.fn()} customWordTypes={[]} />);

    const autoFillBtn = screen.getByRole('button', { name: /Auto-fill/i });
    expect(autoFillBtn).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText('Enter word...'), {
      target: { value: 'resilience' },
    });
    expect(autoFillBtn).not.toBeDisabled();

    fireEvent.click(autoFillBtn);

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Vietnamese meaning...')).toHaveValue('khả năng phục hồi');
    });
    expect(screen.getByPlaceholderText('/ˈwɜːrd/')).toHaveValue('/rɪˈzɪl.jəns/');
    expect(screen.getByPlaceholderText('How is it used?')).toHaveValue(
      'Resilience helps learners recover quickly.',
    );
    expect(screen.getByPlaceholderText('https://...')).toHaveValue(
      'https://audio.example/resilience.mp3',
    );
    expect(screen.getByRole('button', { name: /Play pronunciation audio/i })).toBeInTheDocument();
    expect(screen.getByTestId('word-autofill-status')).toHaveTextContent(/Auto-filled!/i);

    fireEvent.click(screen.getByRole('button', { name: /common\.save/i }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        word: 'resilience',
        meaningVi: 'khả năng phục hồi',
        type: 'noun',
        phonetic: '/rɪˈzɪl.jəns/',
        audioUrl: 'https://audio.example/resilience.mp3',
        example: 'Resilience helps learners recover quickly.',
        synonyms: ['toughness', 'grit'],
        antonyms: ['fragility'],
      }),
    );
  });

  it('preserves user-typed Vietnamese meaning while auto-filling empty fields, and handles not-found gracefully', async () => {
    vi.spyOn(wordLookup, 'lookupWordMetadata')
      .mockResolvedValueOnce({
        found: true,
        word: 'eloquent',
        meaningVi: 'hùng biện',
        type: 'adj',
        phonetic: '/ˈel.ə.kwənt/',
        audioUrl: '',
        example: 'She gave an eloquent speech.',
        synonyms: ['articulate'],
        antonyms: [],
        definitionEn: 'Fluent or persuasive in speaking or writing.',
      })
      .mockResolvedValueOnce({
        found: false,
        word: 'zzzznotaword',
        meaningVi: '',
        type: '',
        phonetic: '',
        audioUrl: '',
        example: '',
        synonyms: [],
        antonyms: [],
        definitionEn: '',
      });

    render(<WordForm onSubmit={vi.fn()} onCancel={vi.fn()} customWordTypes={[]} />);

    fireEvent.change(screen.getByPlaceholderText('Enter word...'), {
      target: { value: 'eloquent' },
    });
    fireEvent.change(screen.getByPlaceholderText('Vietnamese meaning...'), {
      target: { value: 'diễn đạt lưu loát (nghĩa của tôi)' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Auto-fill/i }));

    await waitFor(() => {
      expect(screen.getByPlaceholderText('/ˈwɜːrd/')).toHaveValue('/ˈel.ə.kwənt/');
    });
    // User's custom meaning must NOT be overwritten
    expect(screen.getByPlaceholderText('Vietnamese meaning...')).toHaveValue(
      'diễn đạt lưu loát (nghĩa của tôi)',
    );

    // Not-found notice
    fireEvent.change(screen.getByPlaceholderText('Enter word...'), {
      target: { value: 'zzzznotaword' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Auto-fill/i }));
    expect(await screen.findByTestId('word-autofill-status')).toHaveTextContent(
      /No dictionary entry found/i,
    );
  });

  it('merges BYOK AI natural Vietnamese meaning with Free Dictionary audio when personal AI key is configured', async () => {
    setStoredAiProvider('groq');
    setStoredAiApiKey('gsk_FormAutoFillKey1234567890123', 'groq');
    setStoredAiModel('llama-3.3-70b-versatile', 'groq');

    vi.spyOn(wordLookup, 'lookupWordMetadata').mockResolvedValue({
      found: true,
      word: 'serendipity',
      meaningVi: 'Quán "Tình cờ"...',
      type: 'noun',
      phonetic: '/ˌsɛ.ɹən.ˈdɪ.pɪ.ti/',
      audioUrl: 'https://api.dictionaryapi.dev/media/pronunciations/en/serendipity-au.mp3',
      example: '',
      synonyms: ['chance'],
      antonyms: [],
      definitionEn: 'Happy chance.',
    });

    mockAiLookupWord.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        ok: true,
        source: 'groq',
        keySource: 'user',
        model: 'llama-3.3-70b-versatile',
        entry: {
          word: 'serendipity',
          meaningVi: 'sự tình cờ may mắn',
          type: 'noun',
          phonetic: '/ˌser.ənˈdɪp.ə.ti/',
          example: 'Finding that café was pure serendipity.',
          definitionEn: 'The occurrence of events by chance in a happy way.',
          synonyms: ['luck', 'fortune'],
          antonyms: ['misfortune'],
        },
      }),
    });

    render(<WordForm onSubmit={vi.fn()} onCancel={vi.fn()} customWordTypes={[]} />);

    fireEvent.change(screen.getByPlaceholderText('Enter word...'), {
      target: { value: 'serendipity' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Auto-fill/i }));

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Vietnamese meaning...')).toHaveValue('sự tình cờ may mắn');
    });
    expect(mockAiLookupWord).toHaveBeenCalledWith({
      word: 'serendipity',
      provider: 'groq',
      apiKey: 'gsk_FormAutoFillKey1234567890123',
      model: 'llama-3.3-70b-versatile',
    });
    expect(screen.getByPlaceholderText('How is it used?')).toHaveValue(
      'Finding that café was pure serendipity.',
    );
    expect(screen.getByPlaceholderText('https://...')).toHaveValue(
      'https://api.dictionaryapi.dev/media/pronunciations/en/serendipity-au.mp3',
    );
    expect(screen.getByTestId('word-autofill-status')).toHaveTextContent(
      /Auto-filled with Groq AI!/i,
    );
  });
});
