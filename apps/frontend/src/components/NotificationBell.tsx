import React, { useEffect, useRef, useState } from 'react';
import { Bell, BookOpen, CheckCheck, Flame, Award, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  useGetNotificationsQuery,
  useGetUnreadNotificationCountQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} from '../store/apiSlice';
import type { NotificationItem, NotificationType } from '../types';
import './NotificationBell.css';

const renderTypeIcon = (type: NotificationType) => {
  switch (type) {
    case 'STUDY_REMINDER':
      return <BookOpen size={16} />;
    case 'STREAK_WARNING':
      return <Flame size={16} />;
    case 'ACHIEVEMENT':
      return <Award size={16} />;
    default:
      return <Sparkles size={16} />;
  }
};

const NotificationBell: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data: unreadData } = useGetUnreadNotificationCountQuery(undefined, {
    refetchOnFocus: true,
    refetchOnReconnect: true,
  });
  const { data: recentData, isFetching } = useGetNotificationsQuery(
    { page: 1, limit: 5 },
    { skip: !open },
  );
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: isMarkingAll }] = useMarkAllNotificationsReadMutation();

  const unreadCount = open
    ? (recentData?.unreadCount ?? unreadData?.unreadCount ?? 0)
    : (unreadData?.unreadCount ?? 0);
  const items = recentData?.data ?? [];

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleClickItem = async (item: NotificationItem) => {
    setOpen(false);
    if (!item.isRead) {
      try {
        await markRead(item.id).unwrap();
      } catch {
        // Navigate even if markRead fails transiently
      }
    }
    navigate(item.actionUrl || '/notifications');
  };

  const handleMarkAll = async () => {
    try {
      await markAllRead().unwrap();
    } catch {
      // Ignore transient error
    }
  };

  return (
    <div className="notif-bell-wrapper" ref={containerRef}>
      <button
        type="button"
        className={`notif-bell-btn ${open ? 'open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-label={t('notifications.bell_aria', 'Notifications')}
        aria-expanded={open}
        aria-haspopup="menu"
        data-testid="navbar-notification-bell"
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="notif-bell-badge" data-testid="navbar-notification-badge">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="notif-dropdown"
          role="menu"
          data-testid="navbar-notification-dropdown"
        >
          <div className="notif-dropdown-header">
            <strong>{t('notifications.recent_title', 'Notifications')}</strong>
            {unreadCount > 0 && (
              <button
                type="button"
                className="notif-text-action"
                onClick={handleMarkAll}
                disabled={isMarkingAll}
              >
                <CheckCheck size={14} />
                {t('notifications.mark_all_read', 'Mark all read')}
              </button>
            )}
          </div>

          <div className="notif-dropdown-list">
            {isFetching && items.length === 0 ? (
              <p className="notif-dropdown-empty">{t('common.loading', 'Loading...')}</p>
            ) : items.length === 0 ? (
              <p className="notif-dropdown-empty">
                {t('notifications.empty_inbox', "You're all caught up! No notifications yet.")}
              </p>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  className={`notif-dropdown-item ${item.isRead ? '' : 'unread'}`}
                  onClick={() => void handleClickItem(item)}
                >
                  <span className={`notif-item-icon type-${item.type.toLowerCase()}`}>
                    {renderTypeIcon(item.type)}
                  </span>
                  <span className="notif-item-content">
                    <span className="notif-item-title">{item.title}</span>
                    <span className="notif-item-body">{item.body}</span>
                  </span>
                  {!item.isRead && <span className="notif-unread-dot" aria-hidden="true" />}
                </button>
              ))
            )}
          </div>

          <div className="notif-dropdown-footer">
            <button
              type="button"
              className="notif-footer-link"
              onClick={() => {
                setOpen(false);
                navigate('/notifications');
              }}
            >
              {t('notifications.view_all', 'View all & settings')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
