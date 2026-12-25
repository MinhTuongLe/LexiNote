import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ModerationPage from './ModerationPage';
import { ToastProvider } from '@/components/ui/Toast';

const mockUseGetPendingModerationWordsQuery = vi.fn();

vi.mock('@/store/api/wordsApi', () => ({
  useGetPendingModerationWordsQuery: (...args: unknown[]) => mockUseGetPendingModerationWordsQuery(...args),
  useUpdateWordMutation: () => [vi.fn(), { isLoading: false }],
  useApproveWordMutation: () => [vi.fn(), { isLoading: false }],
  useRejectWordMutation: () => [vi.fn(), { isLoading: false }],
  useRequestEditWordMutation: () => [vi.fn(), { isLoading: false }],
  useBatchApproveWordsMutation: () => [vi.fn(), { isLoading: false }],
  useBatchRejectWordsMutation: () => [vi.fn(), { isLoading: false }],
}));

describe('ModerationPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('reads ?search= from URL query params and passes it to pending query', () => {
    mockUseGetPendingModerationWordsQuery.mockReturnValue({
      data: { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 1 } },
      isLoading: false,
      isFetching: false,
      isError: false,
      error: undefined,
      refetch: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/dashboard/moderation?search=serendipity']}>
        <ToastProvider>
          <ModerationPage />
        </ToastProvider>
      </MemoryRouter>
    );

    expect(mockUseGetPendingModerationWordsQuery).toHaveBeenCalledWith(
      expect.objectContaining({ search: 'serendipity', status: 'PENDING' })
    );
  });

  it('shows error banner instead of Moderation Queue Clear when API errors', () => {
    mockUseGetPendingModerationWordsQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
      isFetching: false,
      isError: true,
      error: { status: 500, data: { message: 'Database down' } },
      refetch: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/dashboard/moderation']}>
        <ToastProvider>
          <ModerationPage />
        </ToastProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/Failed to load moderation queue/i);
    expect(screen.queryByText(/Moderation Queue Clear/i)).not.toBeInTheDocument();
  });
});
