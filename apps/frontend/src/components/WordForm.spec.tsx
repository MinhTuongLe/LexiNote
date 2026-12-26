import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import WordForm from './WordForm';
import * as wordLookup from '../utils/wordLookup';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, defaultOrOpts?: string | { defaultValue?: string; def?: string }) => {
      if (typeof defaultOrOpts === 'string') return defaultOrOpts;
      if (defaultOrOpts?.defaultValue) {
        return defaultOrOpts.def
          ? defaultOrOpts.defaultValue.replace('{{def}}', defaultOrOpts.def)
          : defaultOrOpts.defaultValue;
      }
      return key;
    },
  }),
}));

vi.mock('../store/apiSlice', () => ({
  useGetSettingsQuery: () => ({ data: undefined }),
}));

describe('WordForm Smart Auto-fill', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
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
});
