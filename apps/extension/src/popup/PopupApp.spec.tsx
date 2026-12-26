import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PopupApp from './PopupApp';
import { DEFAULT_SETTINGS } from '../shared/constants';
import type { ExtensionStateSnapshot } from '../shared/types';

const mockSendMessage = vi.fn();
const mockTabsCreate = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  (globalThis as unknown as { chrome: unknown }).chrome = {
    runtime: {
      sendMessage: mockSendMessage,
      getManifest: () => ({ version: '1.0.0', name: 'LexiNote' }),
    },
    tabs: {
      create: mockTabsCreate,
    },
  };
});

describe('PopupApp', () => {
  it('renders login form when signed out and signs in via background message', async () => {
    const signedOutState: ExtensionStateSnapshot = {
      auth: null,
      settings: { ...DEFAULT_SETTINGS },
      dueCount: 0,
      lastDueSyncAt: null,
      pendingQueueCount: 0,
    };
    const signedInState: ExtensionStateSnapshot = {
      ...signedOutState,
      auth: {
        token: 'tok',
        user: { id: 1, email: 'alice@lexinote.app', fullName: 'Alice', avatar: '🐰' },
      },
      dueCount: 3,
    };

    mockSendMessage
      .mockResolvedValueOnce({ ok: true, data: signedOutState })
      .mockResolvedValueOnce({ ok: true, data: signedInState });

    render(<PopupApp />);

    const emailInput = await screen.findByLabelText(/Email/i);
    const passwordInput = screen.getByLabelText(/Password/i);

    fireEvent.change(emailInput, { target: { value: 'alice@lexinote.app' } });
    fireEvent.change(passwordInput, { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(mockSendMessage).toHaveBeenCalledWith({
        type: 'LOGIN',
        email: 'alice@lexinote.app',
        password: 'secret123',
      });
    });

    expect(await screen.findByText('Alice')).toBeInTheDocument();
  });

  it('allows quick-adding a word and flipping/rating a mini flashcard when authenticated', async () => {
    const signedInState: ExtensionStateSnapshot = {
      auth: {
        token: 'tok',
        user: { id: 1, email: 'alice@lexinote.app', fullName: 'Alice', avatar: '🐰' },
      },
      settings: { ...DEFAULT_SETTINGS },
      dueCount: 1,
      lastDueSyncAt: Date.now(),
      pendingQueueCount: 0,
    };

    mockSendMessage.mockImplementation(async (msg: { type: string }) => {
      if (msg.type === 'GET_STATE') return { ok: true, data: signedInState };
      if (msg.type === 'SAVE_WORD') return { ok: true, queued: false, data: { id: 9, word: 'tenacity' } };
      if (msg.type === 'GET_DUE_REVIEWS') {
        return {
          ok: true,
          data: [
            {
              id: 55,
              interval: 1,
              easeFactor: 2.5,
              word: {
                id: 12,
                word: 'resilience',
                meaningVi: 'khả năng phục hồi',
                phonetic: '/rɪˈzɪl.jəns/',
                type: 'noun',
              },
            },
          ],
        };
      }
      if (msg.type === 'SUBMIT_REVIEW') return { ok: true };
      return { ok: true };
    });

    render(<PopupApp />);

    // Quick add word
    const wordInput = await screen.findByLabelText(/English Word/i);
    fireEvent.change(wordInput, { target: { value: 'tenacity' } });
    fireEvent.change(screen.getByLabelText(/Vietnamese Meaning/i), {
      target: { value: 'sự kiên trì' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save to LexiNote/i }));

    await waitFor(() => {
      expect(mockSendMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'SAVE_WORD',
          payload: expect.objectContaining({
            word: 'tenacity',
            meaningVi: 'sự kiên trì',
          }),
        }),
      );
    });

    // Switch to Mini Review tab
    fireEvent.click(screen.getByRole('button', { name: /Review/i }));
    expect(await screen.findByText('resilience')).toBeInTheDocument();

    // Flip flashcard & rate Good (4)
    fireEvent.click(screen.getByRole('button', { name: /Reveal Meaning/i }));
    expect(await screen.findByText('khả năng phục hồi')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Good/i }));

    await waitFor(() => {
      expect(mockSendMessage).toHaveBeenCalledWith({
        type: 'SUBMIT_REVIEW',
        reviewId: 55,
        quality: 4,
      });
    });
  });
});
