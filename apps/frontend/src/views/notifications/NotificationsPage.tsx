import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Award,
  Bell,
  BellOff,
  BellRing,
  BookOpen,
  Check,
  CheckCheck,
  Clock,
  Flame,
  Globe,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import BackButton from '../../components/BackButton';
import Button from '../../components/Button';
import Card from '../../components/Card';
import PwaInstallGuideModal from '../../components/PwaInstallGuideModal';
import {
  useClearReadNotificationsMutation,
  useDeleteNotificationMutation,
  useDeletePushSubscriptionMutation,
  useGetNotificationsQuery,
  useGetPushConfigQuery,
  useGetPushSubscriptionsQuery,
  useGetSettingsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useSendTestNotificationMutation,
  useSubscribePushMutation,
  useUnsubscribePushMutation,
  useUpdateSettingsMutation,
} from '../../store/apiSlice';
import {
  getBrowserTimezone,
  getCurrentBrowserPushEndpoint,
  getNotificationPermission,
  isWebPushSupported,
  subscribeBrowserPush,
  unsubscribeBrowserPush,
} from '../../utils/pushNotifications';
import { isIosDevice, isStandalonePwa } from '../../utils/pwa';
import { getApiErrorMessage } from '../../utils/errorUtils';
import type { NotificationItem, NotificationType } from '../../types';
import './NotificationsPage.css';

interface NotificationsPageProps {
  onBack: () => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);

const formatHourLabel = (hour: number): string =>
  `${String(hour).padStart(2, '0')}:00`;

const NotificationsPage: React.FC<NotificationsPageProps> = ({ onBack }) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t } = useTranslation();

  const initialTab = searchParams.get('tab') === 'settings' ? 'settings' : 'inbox';
  const [activeTab, setActiveTab] = useState<'inbox' | 'settings'>(initialTab);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const { data: notifResponse, isLoading: notifLoading } = useGetNotificationsQuery({
    page: 1,
    limit: 50,
    unreadOnly,
  });
  const { data: settingsData } = useGetSettingsQuery();
  const { data: pushConfig } = useGetPushConfigQuery();
  const { data: subscriptions = [] } = useGetPushSubscriptionsQuery();

  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: isMarkingAll }] = useMarkAllNotificationsReadMutation();
  const [deleteNotif] = useDeleteNotificationMutation();
  const [clearRead, { isLoading: isClearingRead }] = useClearReadNotificationsMutation();
  const [subscribePushApi, { isLoading: isSubscribing }] = useSubscribePushMutation();
  const [unsubscribePushApi, { isLoading: isUnsubscribing }] = useUnsubscribePushMutation();
  const [deleteSubApi] = useDeletePushSubscriptionMutation();
  const [sendTestApi, { isLoading: isSendingTest }] = useSendTestNotificationMutation();
  const [updateSettings, { isLoading: isSavingPrefs }] = useUpdateSettingsMutation();

  const [nowTs, setNowTs] = useState<number>(() => Date.now());
  const [currentEndpoint, setCurrentEndpoint] = useState<string | null>(null);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermission(),
  );
  const [statusFeedback, setStatusFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [isPwaGuideOpen, setIsPwaGuideOpen] = useState(false);

  const remoteNotifSettings = settingsData?.notifications;
  const [studyReminderDraft, setStudyReminderDraft] = useState<boolean | null>(null);
  const [streakWarningDraft, setStreakWarningDraft] = useState<boolean | null>(null);
  const [achievementDraft, setAchievementDraft] = useState<boolean | null>(null);
  const [reminderHourDraft, setReminderHourDraft] = useState<number | null>(null);
  const [timezoneDraft, setTimezoneDraft] = useState<string | null>(null);

  const studyReminderEnabled = studyReminderDraft ?? remoteNotifSettings?.studyReminderEnabled ?? true;
  const streakWarningEnabled = streakWarningDraft ?? remoteNotifSettings?.streakWarningEnabled ?? true;
  const achievementEnabled = achievementDraft ?? remoteNotifSettings?.achievementEnabled ?? true;
  const reminderHour = reminderHourDraft ?? remoteNotifSettings?.reminderHour ?? 20;
  const timezone = timezoneDraft ?? remoteNotifSettings?.timezone ?? getBrowserTimezone();

  const pushSupported = isWebPushSupported();
  const isIosNonStandalone = isIosDevice() && !isStandalonePwa();
  const isThisDeviceSubscribed = Boolean(
    currentEndpoint && subscriptions.some((s) => s.endpoint === currentEndpoint),
  );

  useEffect(() => {
    void getCurrentBrowserPushEndpoint().then((ep) => setCurrentEndpoint(ep));
    const timer = window.setInterval(() => setNowTs(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const switchTab = (nextTab: 'inbox' | 'settings') => {
    setActiveTab(nextTab);
    setStatusFeedback(null);
    const nextParams = new URLSearchParams(searchParams);
    if (nextTab === 'settings') nextParams.set('tab', 'settings');
    else nextParams.delete('tab');
    setSearchParams(nextParams, { replace: true });
  };

  const formatRelativeTime = (ts: number): string => {
    const diffMin = Math.max(0, Math.floor((nowTs - ts) / 60000));
    if (diffMin < 1) return t('notifications.just_now', 'Just now');
    if (diffMin < 60) return t('notifications.minutes_ago', { count: diffMin, defaultValue: `${diffMin}m ago` });
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return t('notifications.hours_ago', { count: diffHours, defaultValue: `${diffHours}h ago` });
    const diffDays = Math.floor(diffHours / 24);
    return t('notifications.days_ago', { count: diffDays, defaultValue: `${diffDays}d ago` });
  };

  const getTypeMeta = (type: NotificationType) => {
    switch (type) {
      case 'STUDY_REMINDER':
        return {
          icon: <BookOpen size={18} />,
          label: t('notifications.type_study_reminder', 'Study Reminder'),
        };
      case 'STREAK_WARNING':
        return {
          icon: <Flame size={18} />,
          label: t('notifications.type_streak_warning', 'Streak Alert'),
        };
      case 'ACHIEVEMENT':
        return {
          icon: <Award size={18} />,
          label: t('notifications.type_achievement', 'Achievement'),
        };
      default:
        return {
          icon: <Sparkles size={18} />,
          label: t('notifications.type_system', 'System'),
        };
    }
  };

  const handleOpenNotification = async (item: NotificationItem) => {
    if (!item.isRead) {
      try {
        await markRead(item.id).unwrap();
      } catch {
        // Proceed with navigation
      }
    }
    if (item.actionUrl) {
      navigate(item.actionUrl);
    }
  };

  const handleEnablePush = async () => {
    setStatusFeedback(null);
    if (!pushConfig?.configured || !pushConfig.publicKey) {
      setStatusFeedback({
        kind: 'err',
        text: t(
          'notifications.push_server_hint',
          'In-app Inbox works right now! To also receive OS push popups, add VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY to the backend environment.',
        ),
      });
      return;
    }

    try {
      const payload = await subscribeBrowserPush(pushConfig.publicKey);
      await subscribePushApi(payload).unwrap();
      await updateSettings({
        notifications: {
          pushEnabled: true,
          studyReminderEnabled,
          streakWarningEnabled,
          achievementEnabled,
          reminderHour,
          timezone,
        },
      }).unwrap();
      setCurrentEndpoint(payload.endpoint);
      setPermission(getNotificationPermission());
      setStatusFeedback({
        kind: 'ok',
        text: t('notifications.push_subscribed_ok', 'Push notifications enabled on this device!'),
      });
    } catch (error: unknown) {
      setPermission(getNotificationPermission());
      const msg = error instanceof Error ? error.message : '';
      if (msg === 'PERMISSION_DENIED') {
        setStatusFeedback({
          kind: 'err',
          text: t(
            'notifications.push_denied_hint',
            'Notifications are currently blocked in your browser site settings. Re-enable them in the address bar lock icon and try again.',
          ),
        });
      } else {
        setStatusFeedback({
          kind: 'err',
          text: getApiErrorMessage(error, t('common.error', 'Something went wrong.')),
        });
      }
    }
  };

  const handleDisablePush = async () => {
    setStatusFeedback(null);
    try {
      const endpoint = (await unsubscribeBrowserPush()) || currentEndpoint;
      if (endpoint) {
        await unsubscribePushApi({ endpoint }).unwrap();
      }
      setCurrentEndpoint(null);
      setStatusFeedback({
        kind: 'ok',
        text: t('notifications.push_unsubscribed_ok', 'Push notifications disabled on this device.'),
      });
    } catch (error: unknown) {
      setStatusFeedback({
        kind: 'err',
        text: getApiErrorMessage(error, t('common.error', 'Something went wrong.')),
      });
    }
  };

  const handleSendTest = async () => {
    setStatusFeedback(null);
    try {
      await sendTestApi().unwrap();
      setStatusFeedback({
        kind: 'ok',
        text: t(
          'notifications.push_test_sent',
          'Test notification sent! Check your Inbox (and OS notification if push is active).',
        ),
      });
    } catch (error: unknown) {
      setStatusFeedback({
        kind: 'err',
        text: getApiErrorMessage(error, t('common.error', 'Something went wrong.')),
      });
    }
  };

  const handleSavePreferences = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatusFeedback(null);
    try {
      await updateSettings({
        notifications: {
          pushEnabled: isThisDeviceSubscribed || subscriptions.length > 0,
          studyReminderEnabled,
          streakWarningEnabled,
          achievementEnabled,
          reminderHour,
          timezone: timezone.trim() || getBrowserTimezone(),
        },
      }).unwrap();
      setStatusFeedback({
        kind: 'ok',
        text: t('notifications.preferences_saved', 'Notification preferences saved!'),
      });
    } catch (error: unknown) {
      setStatusFeedback({
        kind: 'err',
        text: getApiErrorMessage(error, t('common.error', 'Something went wrong.')),
      });
    }
  };

  const handleRemoveDevice = async (id: number, endpoint: string) => {
    setStatusFeedback(null);
    try {
      await deleteSubApi(id).unwrap();
      if (endpoint === currentEndpoint) {
        await unsubscribeBrowserPush().catch(() => {});
        setCurrentEndpoint(null);
      }
      setStatusFeedback({
        kind: 'ok',
        text: t('notifications.device_removed', 'Device removed from push notifications.'),
      });
    } catch (error: unknown) {
      setStatusFeedback({
        kind: 'err',
        text: getApiErrorMessage(error, t('common.error', 'Something went wrong.')),
      });
    }
  };

  const items = notifResponse?.data ?? [];
  const unreadCount = notifResponse?.unreadCount ?? 0;

  const pushBadgeLabel = isIosNonStandalone
    ? t('notifications.push_status_ios_install_required', 'Add to Home Screen first')
    : !pushSupported
      ? t('notifications.push_status_unsupported', 'Not supported here')
      : permission === 'denied'
        ? t('notifications.push_status_denied', 'Blocked in browser')
        : isThisDeviceSubscribed
          ? t('notifications.push_status_enabled', 'Active on this device')
          : pushConfig && !pushConfig.configured
            ? t('notifications.push_status_server_unconfigured', 'Server keys pending')
            : t('notifications.push_status_disabled', 'Not enabled on this device');

  return (
    <div className="notifications-page animate-pop">
      <div className="notifications-header">
        <BackButton onClick={onBack} />
        <div className="notifications-title-block">
          <h2>
            <Bell size={24} /> {t('notifications.title', 'Notifications')}
          </h2>
          <p>{t('notifications.subtitle', 'Stay on top of study reminders, streaks, and push devices')}</p>
        </div>
      </div>

      <div className="notif-page-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'inbox'}
          className={`notif-tab-btn ${activeTab === 'inbox' ? 'active' : ''}`}
          onClick={() => switchTab('inbox')}
        >
          <Bell size={16} />
          {t('notifications.tab_inbox', 'Inbox')}
          {unreadCount > 0 && <span className="notif-tab-pill">{unreadCount}</span>}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'settings'}
          className={`notif-tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => switchTab('settings')}
        >
          <Clock size={16} />
          {t('notifications.tab_settings', 'Reminders & Push')}
        </button>
      </div>

      {statusFeedback && (
        <div
          role={statusFeedback.kind === 'err' ? 'alert' : 'status'}
          className={`notif-feedback-banner ${statusFeedback.kind}`}
        >
          {statusFeedback.text}
        </div>
      )}

      {activeTab === 'inbox' ? (
        <Card className="notif-main-card">
          <div className="notif-toolbar">
            <div className="notif-filter-group">
              <button
                type="button"
                className={`notif-filter-chip ${!unreadOnly ? 'active' : ''}`}
                onClick={() => setUnreadOnly(false)}
              >
                {t('notifications.filter_all', 'All')}
              </button>
              <button
                type="button"
                className={`notif-filter-chip ${unreadOnly ? 'active' : ''}`}
                onClick={() => setUnreadOnly(true)}
              >
                {t('notifications.filter_unread', 'Unread')} ({unreadCount})
              </button>
            </div>
            <div className="notif-bulk-actions">
              {unreadCount > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void markAllRead()}
                  isLoading={isMarkingAll}
                >
                  <CheckCheck size={15} /> {t('notifications.mark_all_read', 'Mark all read')}
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => void clearRead()}
                isLoading={isClearingRead}
              >
                <Trash2 size={15} /> {t('notifications.clear_read', 'Clear read')}
              </Button>
            </div>
          </div>

          {notifLoading ? (
            <p className="notif-empty-state">{t('common.loading', 'Loading...')}</p>
          ) : items.length === 0 ? (
            <div className="notif-empty-state">
              <Bell size={34} />
              <p>
                {unreadOnly
                  ? t('notifications.empty_unread', 'No unread notifications right now.')
                  : t('notifications.empty_inbox', "You're all caught up! No notifications yet.")}
              </p>
              <Button variant="secondary" size="sm" onClick={handleSendTest} isLoading={isSendingTest}>
                <Send size={14} /> {t('notifications.push_test_btn', 'Send Test Notification')}
              </Button>
            </div>
          ) : (
            <div className="notif-inbox-list">
              {items.map((item) => {
                const meta = getTypeMeta(item.type);
                return (
                  <div
                    key={item.id}
                    className={`notif-inbox-row ${item.isRead ? 'read' : 'unread'}`}
                    data-testid={`notification-row-${item.id}`}
                  >
                    <button
                      type="button"
                      className="notif-row-main"
                      onClick={() => void handleOpenNotification(item)}
                    >
                      <span className={`notif-item-icon type-${item.type.toLowerCase()}`}>
                        {meta.icon}
                      </span>
                      <span className="notif-row-text">
                        <span className="notif-row-meta">
                          <span className="notif-type-badge">{meta.label}</span>
                          <span className="notif-time">{formatRelativeTime(item.createdAt)}</span>
                        </span>
                        <strong>{item.title}</strong>
                        <p>{item.body}</p>
                      </span>
                    </button>
                    <div className="notif-row-actions">
                      {!item.isRead && (
                        <button
                          type="button"
                          className="notif-icon-action"
                          onClick={() => void markRead(item.id)}
                          aria-label={t('notifications.mark_read', 'Mark as read')}
                          title={t('notifications.mark_read', 'Mark as read')}
                        >
                          <Check size={15} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="notif-icon-action danger"
                        onClick={() => void deleteNotif(item.id)}
                        aria-label={t('notifications.delete', 'Delete')}
                        title={t('notifications.delete', 'Delete')}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      ) : (
        <div className="notif-settings-stack">
          <div data-testid="notifications-push-card">
            <Card className="notif-settings-card">
              <div className="notif-card-head">
              <div className="notif-card-title">
                <BellRing size={20} />
                <h3>{t('notifications.push_card_title', 'Browser & Mobile Push (Web Push)')}</h3>
              </div>
              <span
                className={`notif-status-pill ${isThisDeviceSubscribed ? 'active' : 'inactive'}`}
              >
                {pushBadgeLabel}
              </span>
            </div>

            <p className="notif-card-desc">
              {t(
                'notifications.push_desc',
                'Receive daily SRS review reminders right on your phone or computer — 100% free via W3C Web Push.',
              )}
            </p>

            {isIosNonStandalone && (
              <p className="notif-hint-box">
                {t(
                  'notifications.push_ios_hint',
                  'On iPhone/iPad Safari, add LexiNote to your Home Screen first (Share → Add to Home Screen), then open the app from the Home Screen to enable Push.',
                )}
              </p>
            )}

            {permission === 'denied' && (
              <p className="notif-hint-box warn">
                {t(
                  'notifications.push_denied_hint',
                  'Notifications are currently blocked in your browser site settings. Re-enable them in the address bar lock icon and try again.',
                )}
              </p>
            )}

            {pushConfig && !pushConfig.configured && (
              <p className="notif-hint-box">
                {t(
                  'notifications.push_server_hint',
                  'In-app Inbox works right now! To also receive OS push popups, add VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY to the backend environment.',
                )}
              </p>
            )}

            <div className="notif-push-actions">
              {isThisDeviceSubscribed ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDisablePush}
                  isLoading={isUnsubscribing}
                >
                  <BellOff size={15} /> {t('notifications.push_disable_btn', 'Disable on This Device')}
                </Button>
              ) : isIosNonStandalone ? (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsPwaGuideOpen(true)}
                >
                  <Smartphone size={15} />{' '}
                  {t('notifications.push_ios_guide_btn', 'How to Enable on iPhone / iPad')}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleEnablePush}
                  isLoading={isSubscribing}
                  disabled={!pushSupported || permission === 'denied'}
                >
                  <BellRing size={15} /> {t('notifications.push_enable_btn', 'Enable Push on This Device')}
                </Button>
              )}

              <Button
                variant="secondary"
                size="sm"
                onClick={handleSendTest}
                isLoading={isSendingTest}
              >
                <Send size={15} /> {t('notifications.push_test_btn', 'Send Test Notification')}
              </Button>
            </div>
            </Card>
          </div>

          <Card className="notif-settings-card">
            <div className="notif-card-head">
              <div className="notif-card-title">
                <Clock size={20} />
                <h3>{t('notifications.schedule_title', 'Daily Reminder Schedule')}</h3>
              </div>
            </div>

            <form className="notif-schedule-form" onSubmit={handleSavePreferences}>
              <label className="notif-toggle-row">
                <div>
                  <strong>{t('notifications.study_reminder_toggle', 'Daily due-words reminder')}</strong>
                  <p>{t('notifications.study_reminder_desc', 'Remind me when I have SRS flashcards due for review.')}</p>
                </div>
                <input
                  type="checkbox"
                  checked={studyReminderEnabled}
                  onChange={(e) => setStudyReminderDraft(e.target.checked)}
                />
              </label>

              <label className="notif-toggle-row">
                <div>
                  <strong>{t('notifications.streak_warning_toggle', 'Daily streak protection alert')}</strong>
                  <p>{t('notifications.streak_warning_desc', "Alert me if I haven't studied yet today so I don't break my streak.")}</p>
                </div>
                <input
                  type="checkbox"
                  checked={streakWarningEnabled}
                  onChange={(e) => setStreakWarningDraft(e.target.checked)}
                />
              </label>

              <label className="notif-toggle-row">
                <div>
                  <strong>{t('notifications.achievement_toggle', 'Achievements & system updates')}</strong>
                  <p>{t('notifications.achievement_desc', 'Notify me about newly unlocked badges and important LexiNote updates.')}</p>
                </div>
                <input
                  type="checkbox"
                  checked={achievementEnabled}
                  onChange={(e) => setAchievementDraft(e.target.checked)}
                />
              </label>

              <div className="notif-time-grid">
                <label className="notif-field">
                  <span>{t('notifications.reminder_hour_label', 'Preferred reminder time')}</span>
                  <select
                    aria-label={t('notifications.reminder_hour_label', 'Preferred reminder time')}
                    value={reminderHour}
                    onChange={(e) => setReminderHourDraft(Number(e.target.value))}
                  >
                    {HOURS.map((h) => (
                      <option key={h} value={h}>
                        {formatHourLabel(h)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="notif-field">
                  <span>{t('notifications.timezone_label', 'Timezone')}</span>
                  <div className="notif-tz-row">
                    <input
                      type="text"
                      aria-label={t('notifications.timezone_label', 'Timezone')}
                      value={timezone}
                      onChange={(e) => setTimezoneDraft(e.target.value)}
                    />
                    <button
                      type="button"
                      className="notif-tz-btn"
                      onClick={() => setTimezoneDraft(getBrowserTimezone())}
                      title={t('notifications.use_browser_tz', 'Use current timezone')}
                    >
                      <Globe size={14} />
                    </button>
                  </div>
                </label>
              </div>

              <div className="notif-form-footer">
                <Button type="submit" variant="primary" size="sm" isLoading={isSavingPrefs}>
                  {t('notifications.save_preferences', 'Save Reminder Preferences')}
                </Button>
              </div>
            </form>
          </Card>

          <Card className="notif-settings-card">
            <div className="notif-card-head">
              <div className="notif-card-title">
                <Smartphone size={20} />
                <h3>{t('notifications.devices_title', 'Registered Push Devices')}</h3>
              </div>
            </div>

            {subscriptions.length === 0 ? (
              <p className="notif-card-desc">
                {t('notifications.devices_empty', 'No push devices registered yet.')}
              </p>
            ) : (
              <div className="notif-devices-list">
                {subscriptions.map((sub) => (
                  <div key={sub.id} className="notif-device-row">
                    <div>
                      <strong>
                        {sub.deviceLabel}{' '}
                        {sub.endpoint === currentEndpoint && (
                          <span className="notif-current-pill">
                            {t('notifications.device_this_browser', 'This browser')}
                          </span>
                        )}
                      </strong>
                      <p>{sub.endpointHost}</p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void handleRemoveDevice(sub.id, sub.endpoint)}
                    >
                      <Trash2 size={14} /> {t('notifications.device_remove', 'Remove')}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {isPwaGuideOpen && (
        <PwaInstallGuideModal
          isOpen={isPwaGuideOpen}
          onClose={() => setIsPwaGuideOpen(false)}
          context="push"
          initialPlatform="ios"
        />
      )}
    </div>
  );
};

export default NotificationsPage;
