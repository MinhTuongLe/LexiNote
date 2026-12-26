import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AiExtractModal from './AiExtractModal';
import {
  setStoredAiApiKey,
  setStoredAiModel,
  setStoredAiProvider,
  setStoredGeminiApiKey,
  setStoredGeminiModel,
} from '../utils/aiSettings';

const mockNavigate = vi.fn();
const mockShowAlert = vi.fn();
const mockExtractWords = vi.fn();
const mockImportWords = vi.fn();

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../context/useCuteDialog', () => ({
  useCuteDialog: () => ({
    showAlert: mockShowAlert,
  }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (
      key: string,
      defaultOrOpts?:
        | string
        | { defaultValue?: string; count?: number; model?: string; min?: number; provider?: string },
    ) => {
      if (typeof defaultOrOpts === 'string') return defaultOrOpts;
      let text = defaultOrOpts?.defaultValue || key;
      if (defaultOrOpts?.count !== undefined) {
        text = text.replace('{{count}}', String(defaultOrOpts.count));
      }
      if (defaultOrOpts?.model !== undefined) {
        text = text.replace('{{model}}', defaultOrOpts.model);
      }
      if (defaultOrOpts?.provider !== undefined) {
        text = text.replace('{{provider}}', defaultOrOpts.provider);
      }
      if (defaultOrOpts?.min !== undefined) {
        text = text.replace('{{min}}', String(defaultOrOpts.min));
      }
      return text;
    },
  }),
}));

vi.mock('../store/apiSlice', () => ({
  useAiExtractWordsMutation: () => [mockExtractWords, { isLoading: false }],
  useImportWordsMutation: () => [mockImportWords, { isLoading: false }],
}));

function renderModal(onClose = vi.fn()) {
  return {
    onClose,
    ...render(
      <MemoryRouter>
        <AiExtractModal isOpen={true} onClose={onClose} />
      </MemoryRouter>,
    ),
  };
}

describe('AiExtractModal Multi-Provider BYOK & source badge UX', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('shows Settings CTA when no personal AI API key is configured and navigates to /settings', () => {
    const { onClose } = renderModal();

    expect(screen.getByText(/No personal AI API key configured yet/i)).toBeInTheDocument();
    const configureBtn = screen.getByRole('button', { name: /Configure in Settings/i });
    fireEvent.click(configureBtn);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('/settings?section=ai&from=ai-extract');
  });

  it('sends stored BYOK provider, apiKey, and model and renders Gemini AI source badge on success', async () => {
    setStoredGeminiApiKey('AIzaSyPersonalByokKey1234567890');
    setStoredGeminiModel('gemini-2.5-flash-lite');

    mockExtractWords.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        success: true,
        source: 'gemini',
        provider: 'gemini',
        keySource: 'user',
        model: 'gemini-2.5-flash-lite',
        words: [
          {
            word: 'resilience',
            meaningVi: 'khả năng phục hồi',
            type: 'noun',
            phonetic: '/rɪˈzɪl.jəns/',
            example: 'Resilience helps learners recover quickly.',
            context: 'tâm lý',
          },
        ],
      }),
    });

    renderModal();

    expect(screen.getByText(/Using your Gemini AI API key \(gemini-2\.5-flash-lite\)/i)).toBeInTheDocument();

    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, {
      target: {
        value: 'Resilience helps learners recover quickly from difficult challenges.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Extract Vocabulary/i }));

    await waitFor(() => {
      expect(mockExtractWords).toHaveBeenCalledWith({
        text: 'Resilience helps learners recover quickly from difficult challenges.',
        maxWords: 10,
        provider: 'gemini',
        apiKey: 'AIzaSyPersonalByokKey1234567890',
        model: 'gemini-2.5-flash-lite',
      });
    });

    expect(await screen.findByText('resilience')).toBeInTheDocument();
    expect(screen.getByTestId('ai-extract-source-badge')).toHaveTextContent('Gemini AI');
  });

  it('sends Groq BYOK credentials and renders Groq AI source badge on success', async () => {
    setStoredAiProvider('groq');
    setStoredAiApiKey('gsk_PersonalGroqKey12345678901234', 'groq');
    setStoredAiModel('llama-3.3-70b-versatile', 'groq');

    mockExtractWords.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        success: true,
        source: 'groq',
        provider: 'groq',
        keySource: 'user',
        model: 'llama-3.3-70b-versatile',
        words: [
          {
            word: 'alacrity',
            meaningVi: 'sự hăng hái',
            type: 'noun',
            phonetic: '/əˈlæk.rə.ti/',
            example: 'She accepted the mission with alacrity.',
            context: 'giao tiếp',
          },
        ],
      }),
    });

    renderModal();

    expect(screen.getByText(/Using your Groq AI API key \(llama-3\.3-70b-versatile\)/i)).toBeInTheDocument();

    fireEvent.change(screen.getByRole('textbox'), {
      target: {
        value: 'She accepted the challenging mission with remarkable alacrity.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Extract Vocabulary/i }));

    await waitFor(() => {
      expect(mockExtractWords).toHaveBeenCalledWith({
        text: 'She accepted the challenging mission with remarkable alacrity.',
        maxWords: 10,
        provider: 'groq',
        apiKey: 'gsk_PersonalGroqKey12345678901234',
        model: 'llama-3.3-70b-versatile',
      });
    });

    expect(await screen.findByText('alacrity')).toBeInTheDocument();
    expect(screen.getByTestId('ai-extract-source-badge')).toHaveTextContent('Groq AI');
  });

  it('renders Heuristic source badge and invalid key notice when provider falls back to heuristic', async () => {
    setStoredGeminiApiKey('AIzaSyInvalidByokKey1234567890');
    mockExtractWords.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        success: true,
        source: 'heuristic',
        keySource: 'none',
        fallbackReason: 'invalid_key',
        words: [
          {
            word: 'withstand',
            meaningVi: 'chịu đựng',
            type: 'verb',
            phonetic: '/wɪðˈstænd/',
            example: 'Learners withstand setbacks.',
            context: 'đời sống',
          },
        ],
      }),
    });

    renderModal();

    fireEvent.change(screen.getByRole('textbox'), {
      target: {
        value: 'Resilience helps learners withstand setbacks and keep improving.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Extract Vocabulary/i }));

    expect(await screen.findByText('withstand')).toBeInTheDocument();
    expect(screen.getByTestId('ai-extract-source-badge')).toHaveTextContent('Heuristic');
    expect(screen.getByText(/Your Gemini AI API key was rejected/i)).toBeInTheDocument();
  });
});
