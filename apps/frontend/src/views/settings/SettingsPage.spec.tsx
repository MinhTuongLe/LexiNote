import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import authReducer from '../../store/authSlice';
import SettingsPage from './SettingsPage';
import {
  AI_API_KEY_STORAGE_KEYS,
  AI_MODEL_STORAGE_KEYS,
  AI_PROVIDER_STORAGE_KEY,
  GEMINI_API_KEY_STORAGE_KEY,
  GEMINI_MODEL_STORAGE_KEY,
  GOOGLE_AI_STUDIO_URL,
} from '../../utils/aiSettings';

const mockShowAlert = vi.fn();
const mockUpdateSettings = vi.fn();
const mockTestAiKey = vi.fn();

vi.mock('../../context/useCuteDialog', () => ({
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
        | { defaultValue?: string; masked?: string; provider?: string; prefix?: string; model?: string; ms?: number },
    ) => {
      if (typeof defaultOrOpts === 'string') return defaultOrOpts;
      if (defaultOrOpts?.defaultValue) {
        let out = defaultOrOpts.defaultValue;
        if (defaultOrOpts.masked) out = out.replace('{{masked}}', defaultOrOpts.masked);
        if (defaultOrOpts.provider) out = out.replace('{{provider}}', defaultOrOpts.provider);
        if (defaultOrOpts.prefix) out = out.replace('{{prefix}}', defaultOrOpts.prefix);
        if (defaultOrOpts.model) out = out.replace('{{model}}', defaultOrOpts.model);
        if (defaultOrOpts.ms !== undefined) out = out.replace('{{ms}}', String(defaultOrOpts.ms));
        return out;
      }
      return key;
    },
    i18n: { language: 'en', changeLanguage: vi.fn() },
  }),
}));

vi.mock('../../store/apiSlice', () => ({
  useGetSettingsQuery: () => ({
    data: {
      preferences: { soundEnabled: true, darkTheme: false },
      learning: { monthlyGoalDays: 20 },
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useUpdateSettingsMutation: () => [mockUpdateSettings, { isLoading: false }],
  useTestAiKeyMutation: () => [mockTestAiKey, { isLoading: false }],
}));

function renderSettingsPage() {
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: {
      auth: {
        user: {
          id: 1,
          email: 'alice@example.com',
          fullName: 'Alice',
          avatar: '🐰',
          settings: {},
        },
        token: 'jwt-token',
        refreshToken: 'refresh-token',
        isAuthenticated: true,
        isInitialized: true,
      },
    },
  });

  return render(
    <Provider store={store}>
      <MemoryRouter>
        <SettingsPage onBack={vi.fn()} />
      </MemoryRouter>
    </Provider>,
  );
}

describe('SettingsPage Multi-Provider BYOK AI configuration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mockUpdateSettings.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ settings: {}, message: 'ok' }),
    });
  });

  it('renders BYOK AI section defaulting to Google Gemini with AI Studio link and unconfigured state', () => {
    renderSettingsPage();

    expect(screen.getByText('AI & Personal API Key (BYOK)')).toBeInTheDocument();
    expect(screen.getByText('Not configured')).toBeInTheDocument();

    const studioLink = screen.getByRole('link', {
      name: /Get a free API key from Google AI Studio/i,
    });
    expect(studioLink).toHaveAttribute('href', GOOGLE_AI_STUDIO_URL);
    expect(studioLink).toHaveAttribute('target', '_blank');

    const keyInput = screen.getByLabelText(/Personal Gemini AI API Key/i) as HTMLInputElement;
    expect(keyInput.type).toBe('password');
  });

  it('validates invalid keys and prevents saving malformed keys', () => {
    renderSettingsPage();

    const keyInput = screen.getByLabelText(/Personal Gemini AI API Key/i);
    fireEvent.change(keyInput, { target: { value: 'too-short' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Key' }));

    expect(screen.getByRole('alert')).toHaveTextContent(/at least 20 characters/i);
    expect(window.localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY)).toBeNull();
  });

  it('saves, reveals/hides, changes model, and clears Gemini API key in localStorage', () => {
    renderSettingsPage();

    const keyInput = screen.getByLabelText(/Personal Gemini AI API Key/i) as HTMLInputElement;
    const validKey = 'AIzaSyTestPersonalKey1234567890ABCD';

    fireEvent.change(keyInput, { target: { value: validKey } });

    // Toggle visibility
    const toggleBtn = screen.getByRole('button', { name: 'Show API key' });
    fireEvent.click(toggleBtn);
    expect(keyInput.type).toBe('text');
    fireEvent.click(screen.getByRole('button', { name: 'Hide API key' }));
    expect(keyInput.type).toBe('password');

    // Save key
    fireEvent.click(screen.getByRole('button', { name: 'Save Key' }));
    expect(window.localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY)).toBe(validKey);
    expect(screen.getByText('Key saved')).toBeInTheDocument();
    expect(screen.getByText(/AIza••••ABCD/)).toBeInTheDocument();

    // Change model via CuteSelect
    const modelTrigger = screen.getByRole('button', { name: /Gemini 2.5 Flash \(Balanced\)/i });
    fireEvent.click(modelTrigger);
    fireEvent.click(screen.getByText('Gemini 2.5 Flash-Lite (Fast & Light)'));
    expect(window.localStorage.getItem(GEMINI_MODEL_STORAGE_KEY)).toBe('gemini-2.5-flash-lite');

    // Clear key
    fireEvent.click(screen.getByRole('button', { name: 'Remove Key' }));
    expect(window.localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY)).toBeNull();
    expect(screen.getByText('Not configured')).toBeInTheDocument();
    expect(keyInput.value).toBe('');
  });

  it('switches AI provider to Groq, saves Groq key & model independently of Gemini', () => {
    renderSettingsPage();

    // Switch provider via CuteSelect
    const providerTrigger = screen.getByRole('button', { name: /Google Gemini \(Free tier\)/i });
    fireEvent.click(providerTrigger);
    fireEvent.click(screen.getByText('Groq (Free tier)'));

    expect(window.localStorage.getItem(AI_PROVIDER_STORAGE_KEY)).toBe('groq');
    expect(screen.getByRole('link', { name: /Get a free API key from Groq Console/i })).toHaveAttribute(
      'href',
      'https://console.groq.com/keys',
    );

    const groqKeyInput = screen.getByLabelText(/Personal Groq AI API Key/i) as HTMLInputElement;
    const groqKey = 'gsk_GroqTestPersonalKey1234567890';
    fireEvent.change(groqKeyInput, { target: { value: groqKey } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Key' }));

    expect(window.localStorage.getItem(AI_API_KEY_STORAGE_KEYS.groq)).toBe(groqKey);
    expect(window.localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY)).toBeNull();

    const modelTrigger = screen.getByRole('button', { name: /Llama 3.3 70B Versatile/i });
    fireEvent.click(modelTrigger);
    fireEvent.click(screen.getByText('Llama 3.1 8B Instant (Ultra Fast)'));
    expect(window.localStorage.getItem(AI_MODEL_STORAGE_KEYS.groq)).toBe('llama-3.1-8b-instant');
  });

  it('tests API key connectivity and displays latency on success or rejection error', async () => {
    mockTestAiKey
      .mockReturnValueOnce({
        unwrap: vi.fn().mockResolvedValue({
          ok: true,
          provider: 'gemini',
          model: 'gemini-2.5-flash',
          latencyMs: 245,
        }),
      })
      .mockReturnValueOnce({
        unwrap: vi.fn().mockResolvedValue({
          ok: false,
          provider: 'gemini',
          model: 'gemini-2.5-flash',
          latencyMs: 110,
          reason: 'invalid_key',
        }),
      });

    renderSettingsPage();

    const keyInput = screen.getByLabelText(/Personal Gemini AI API Key/i);
    fireEvent.change(keyInput, { target: { value: 'AIzaSyTestConnectionKey1234567890' } });

    const testBtn = screen.getByRole('button', { name: /Test Connection/i });
    fireEvent.click(testBtn);

    await waitFor(() => {
      expect(mockTestAiKey).toHaveBeenCalledWith({
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        apiKey: 'AIzaSyTestConnectionKey1234567890',
      });
    });
    expect(await screen.findByTestId('ai-key-test-result')).toHaveTextContent(
      /Connected to Gemini AI \(gemini-2\.5-flash\) in 245ms/i,
    );

    // Invalid key response
    fireEvent.click(testBtn);
    expect(await screen.findByTestId('ai-key-test-result')).toHaveTextContent(
      /Gemini AI rejected this API key/i,
    );
  });

  it('renders Chrome Extension section and opens the setup guide modal', () => {
    renderSettingsPage();

    expect(screen.getByText('Chrome Extension (Free)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Install Guide/i }));

    expect(screen.getByText(/4-Step Quick Install/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Download Extension/i })).toHaveAttribute(
      'href',
      '/downloads/lexinote-extension.zip',
    );
  });

  it('keeps PWA install guide closed until user clicks How to Install', () => {
    renderSettingsPage();

    expect(screen.queryByTestId('pwa-install-guide-modal')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /How to Install/i }));

    expect(screen.getByTestId('pwa-install-guide-modal')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /iPhone \/ iPad/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Android/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Desktop/i })).toBeInTheDocument();
  });
});
