import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../store/authSlice';
import ExtensionGuideModal from './ExtensionGuideModal';
import {
  setStoredAiApiKey,
  setStoredAiModel,
  setStoredAiProvider,
} from '../utils/aiSettings';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (
      key: string,
      defaultOrOpts?:
        | string
        | { defaultValue?: string; version?: string; current?: string; latest?: string },
    ) => {
      if (typeof defaultOrOpts === 'string') return defaultOrOpts;
      let text = defaultOrOpts?.defaultValue || key;
      if (defaultOrOpts?.version) text = text.replace('{{version}}', defaultOrOpts.version);
      if (defaultOrOpts?.current) text = text.replace('{{current}}', defaultOrOpts.current);
      if (defaultOrOpts?.latest) text = text.replace('{{latest}}', defaultOrOpts.latest);
      return text;
    },
    i18n: { language: 'en' },
  }),
}));

function renderGuideModal() {
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: {
      auth: {
        user: {
          id: 1,
          email: 'alice@example.com',
          fullName: 'Alice',
          avatar: '🐰',
          settings: { preferences: { darkTheme: false } },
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
      <ExtensionGuideModal isOpen={true} onClose={vi.fn()} />
    </Provider>,
  );
}

describe('ExtensionGuideModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    delete document.documentElement.dataset.lexinoteExtension;
  });

  it('shows download button and 4-step chrome://extensions guide when extension is not installed', () => {
    renderGuideModal();

    const downloadLink = screen.getByRole('link', { name: /Download Extension/i });
    expect(downloadLink).toHaveAttribute('href', '/downloads/lexinote-extension.zip');
    expect(screen.getByText('chrome://extensions')).toBeInTheDocument();
    expect(screen.getByText(/Enable Developer mode:/i)).toBeInTheDocument();
    expect(screen.getByText(/Load unpacked & sync:/i)).toBeInTheDocument();
  });

  it('shows update notice when an older extension version is detected', () => {
    document.documentElement.dataset.lexinoteExtension = '1.0.0';
    renderGuideModal();

    expect(screen.getByTestId('ext-update-notice')).toHaveTextContent(/v1\.0\.0 → v1\.1\.0/i);
    expect(screen.getByText(/Update v1\.1\.0/i)).toBeInTheDocument();
  });

  it('shows connected badge and performs 1-click session sync with multi-provider AI config when latest extension is detected', async () => {
    document.documentElement.dataset.lexinoteExtension = '1.1.0';
    setStoredAiProvider('groq');
    setStoredAiApiKey('gsk_SyncModalKey123456789012345', 'groq');
    setStoredAiModel('llama-3.3-70b-versatile', 'groq');

    let capturedPayload: Record<string, unknown> | undefined;
    const listener = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        requestId?: string;
        payload?: Record<string, unknown>;
      };
      if (data?.type === 'LEXINOTE_EXTENSION_SYNC_REQUEST') {
        capturedPayload = data.payload;
        window.postMessage(
          {
            type: 'LEXINOTE_EXTENSION_SYNC_RESPONSE',
            requestId: data.requestId,
            ok: true,
            version: '1.1.0',
          },
          '*',
        );
      }
    };
    window.addEventListener('message', listener);

    try {
      renderGuideModal();

      expect(screen.getByText(/Connected \(v1\.1\.0\)/i)).toBeInTheDocument();
      expect(screen.queryByTestId('ext-update-notice')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /Sync Account & AI Key/i }));

      await waitFor(() => {
        expect(screen.getByRole('status')).toHaveTextContent(/Synced successfully/i);
      });
      expect(capturedPayload).toEqual(
        expect.objectContaining({
          aiProvider: 'groq',
          aiApiKey: 'gsk_SyncModalKey123456789012345',
          aiModel: 'llama-3.3-70b-versatile',
        }),
      );
    } finally {
      window.removeEventListener('message', listener);
    }
  });
});
