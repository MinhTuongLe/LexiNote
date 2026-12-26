import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NotificationsPage from './NotificationsPage';

const mockMarkRead = vi.fn().mockReturnValue({ unwrap: () => Promise.resolve({}) });
const mockMarkAllRead = vi.fn().mockReturnValue({ unwrap: () => Promise.resolve({ updated: 1 }) });
const mockDeleteNotif = vi.fn().mockReturnValue({ unwrap: () => Promise.resolve({ deleted: true }) });
const mockClearRead = vi.fn().mockReturnValue({ unwrap: () => Promise.resolve({ deleted: 1 }) });
const mockSendTest = vi.fn().mockReturnValue({ unwrap: () => Promise.resolve({}) });
const mockUpdateSettings = vi.fn().mockReturnValue({ unwrap: () => Promise.resolve({}) });
const mockSubscribePush = vi.fn().mockReturnValue({ unwrap: () => Promise.resolve({}) });
const mockUnsubscribePush = vi.fn().mockReturnValue({ unwrap: () => Promise.resolve({}) });
const mockDeleteSub = vi.fn().mockReturnValue({ unwrap: () => Promise.resolve({}) });

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, defaultOrOpts?: string | { defaultValue?: string }) =>
      typeof defaultOrOpts === 'string' ? defaultOrOpts : defaultOrOpts?.defaultValue || _key,
  }),
}));

vi.mock('../../store/apiSlice', () => ({
  useGetNotificationsQuery: () => ({
    data: {
      data: [
        {
          id: 1,
          type: 'STUDY_REMINDER',
          title: 'You have 5 words due for review',
          body: 'Take 3 minutes to review your flashcards.',
          actionUrl: '/study',
          isRead: false,
          createdAt: Date.now() - 60000,
        },
      ],
      unreadCount: 1,
      meta: { total: 1, page: 1, limit: 50, totalPages: 1 },
    },
    isLoading: false,
  }),
  useGetSettingsQuery: () => ({
    data: {
      notifications: {
        pushEnabled: false,
        studyReminderEnabled: true,
        streakWarningEnabled: true,
        achievementEnabled: true,
        reminderHour: 20,
        timezone: 'Asia/Ho_Chi_Minh',
      },
    },
  }),
  useGetPushConfigQuery: () => ({
    data: { configured: true, publicKey: 'BTestVapidPublicKey' },
  }),
  useGetPushSubscriptionsQuery: () => ({
    data: [
      {
        id: 7,
        endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
        endpointHost: 'fcm.googleapis.com',
        deviceLabel: 'Chrome on Linux',
        createdAt: Date.now(),
      },
    ],
  }),
  useMarkNotificationReadMutation: () => [mockMarkRead],
  useMarkAllNotificationsReadMutation: () => [mockMarkAllRead, { isLoading: false }],
  useDeleteNotificationMutation: () => [mockDeleteNotif],
  useClearReadNotificationsMutation: () => [mockClearRead, { isLoading: false }],
  useSubscribePushMutation: () => [mockSubscribePush, { isLoading: false }],
  useUnsubscribePushMutation: () => [mockUnsubscribePush, { isLoading: false }],
  useDeletePushSubscriptionMutation: () => [mockDeleteSub],
  useSendTestNotificationMutation: () => [mockSendTest, { isLoading: false }],
  useUpdateSettingsMutation: () => [mockUpdateSettings, { isLoading: false }],
}));

describe('NotificationsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders inbox notifications and supports marking all read', () => {
    render(
      <MemoryRouter initialEntries={['/notifications']}>
        <NotificationsPage onBack={vi.fn()} />
      </MemoryRouter>,
    );

    expect(screen.getByText('You have 5 words due for review')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Mark all read/i }));
    expect(mockMarkAllRead).toHaveBeenCalledTimes(1);
  });

  it('allows switching to Reminders & Push tab, saving schedule, sending test, and removing a push device', async () => {
    render(
      <MemoryRouter initialEntries={['/notifications?tab=settings']}>
        <NotificationsPage onBack={vi.fn()} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId('notifications-push-card')).toBeInTheDocument();
    expect(screen.getByText('Chrome on Linux')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Preferred reminder time/i), {
      target: { value: '21' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Reminder Preferences/i }));

    await waitFor(() => {
      expect(mockUpdateSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          notifications: expect.objectContaining({
            reminderHour: 21,
            timezone: 'Asia/Ho_Chi_Minh',
          }),
        }),
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /Send Test Notification/i }));
    await waitFor(() => {
      expect(mockSendTest).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole('button', { name: /Remove/i }));
    await waitFor(() => {
      expect(mockDeleteSub).toHaveBeenCalledWith(7);
    });
  });
});
