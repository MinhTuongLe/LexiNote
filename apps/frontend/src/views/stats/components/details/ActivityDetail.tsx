import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { ArrowLeft } from 'lucide-react';
import Card from '../../../../components/Card';
import Button from '../../../../components/Button';
import i18n from '../../../../i18n';

import { useGetStudyStatsQuery } from '../../../../store/apiSlice';
import type { RootState } from '../../../../store';
import type { StudyStats } from '../../../../types';

interface ActivityDetailProps {
  stats?: StudyStats;
}

const parseLocalDate = (dateStr: string): Date => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

const isImageAvatar = (avatar?: string | null): boolean =>
  Boolean(avatar && /^(https?:\/\/|\/|data:image\/)/i.test(avatar.trim()));

const ActivityDetail: React.FC<ActivityDetailProps> = ({ stats: initialStats }) => {
  const { t } = useTranslation();
  const userAvatar = useSelector((state: RootState) => state.auth.user?.avatar);
  const [viewDate, setViewDate] = React.useState(new Date());
  const [showMonthPicker, setShowMonthPicker] = React.useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = React.useState<string | null>(null);
  const monthPickerRef = useRef<HTMLDivElement>(null);
  const avatarLoadError = Boolean(userAvatar && failedAvatarUrl === userAvatar);

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  // Fetch monthly data for the calendar
  const { data: monthlyStats, isLoading, isFetching, isError, refetch } = useGetStudyStatsQuery({
    year: viewDate.getFullYear(),
    month: viewDate.getMonth()
  });

  useEffect(() => {
    if (!showMonthPicker) return undefined;
    const handleClickOutside = (event: MouseEvent) => {
      if (monthPickerRef.current && !monthPickerRef.current.contains(event.target as Node)) {
        setShowMonthPicker(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowMonthPicker(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showMonthPicker]);

  const activeStats = monthlyStats || initialStats;

  if (isLoading && !activeStats) {
    return (
      <Card className="empty-stats-card">
        <p>{t('common.loading')}</p>
      </Card>
    );
  }

  if (isError && !activeStats) {
    return (
      <Card className="empty-stats-card" role="alert">
        <h2>{t('common.error')}</h2>
        <p>{t('stats.load_error', 'Could not load your study statistics.')}</p>
        <Button variant="outline" onClick={() => refetch()}>{t('common.retry', 'Retry')}</Button>
      </Card>
    );
  }

  if (!activeStats) return null;

  const handlePrevMonth = () => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));
  };
  
  const handleNextMonth = () => {
    const next = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1);
    if (next <= new Date(currentYear, currentMonth, 1)) setViewDate(next);
  };

  const handleSelectMonth = (month: number) => {
    if (viewDate.getFullYear() > currentYear || (viewDate.getFullYear() === currentYear && month > currentMonth)) {
      return;
    }
    setViewDate(new Date(viewDate.getFullYear(), month, 1));
    setShowMonthPicker(false);
  };

  const handleSelectYear = (year: number) => {
    if (year > currentYear) return;
    const clampedMonth = year === currentYear && viewDate.getMonth() > currentMonth ? currentMonth : viewDate.getMonth();
    setViewDate(new Date(year, clampedMonth, 1));
  };

  const daysInMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1).getDay();
  const startOffset = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;

  const monthName = viewDate.toLocaleDateString(i18n.language, { month: 'long' });
  const yearNum = viewDate.getFullYear();
  const isCurrentMonth = viewDate.getMonth() === currentMonth && yearNum === currentYear;

  const studiedDaysCount = activeStats.monthlyStudiedDays ?? activeStats.weeklyActivity.filter((d) => d.count > 0).length;
  const goalDays = Math.max(activeStats.monthlyGoalDays ?? 20, 1);
  const goalPercent = Math.min((studiedDaysCount / goalDays) * 100, 100);
  const selectableYears = [yearNum - 2, yearNum - 1, yearNum, yearNum + 1].filter((y) => y <= currentYear).slice(-3);

  return (
    <div className="detail-view animate-slide-up activity-diary">
      {isError && (
        <Card className="empty-stats-card" role="alert" style={{ marginBottom: 16 }}>
          <p>{t('stats.load_error', 'Could not load your study statistics.')}</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>{t('common.retry', 'Retry')}</Button>
        </Card>
      )}
      <div className="activity-top-row">
        <Card className="greeting-card pink-gradient">
          <div className="avatar-placeholder">
            {isImageAvatar(userAvatar) && !avatarLoadError ? (
              <img
                src={userAvatar}
                alt="Avatar"
                style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
                onError={() => setFailedAvatarUrl(userAvatar || null)}
              />
            ) : (
              userAvatar && !isImageAvatar(userAvatar) ? userAvatar : '🐰'
            )}
          </div>
          <div className="greeting-text">
              <h2>{studiedDaysCount > 0 ? t('stats.good_job') : t('stats.start_journey')}</h2>
              <p>{studiedDaysCount > 0 
                ? t('stats.activity_summary', { count: studiedDaysCount })
                : t('stats.no_activity_this_month')}
              </p>
          </div>
        </Card>

        <Card className="goal-card-v2 header-goal">
           <div className="goal-header">
              <h4>{t('stats.monthly_goal')}</h4>
              <div className="goal-badges-mini">✨</div>
           </div>
           <div className="goal-visual-container">
              <div className="goal-progress-wrapper">
                 <div className="goal-track">
                    <div className="goal-fill-v2" style={{ width: `${goalPercent}%` }}>
                       <div className="goal-shimmer"></div>
                    </div>
                 </div>
              </div>
              <div className="goal-stats-v2">
                 <span className="current">{studiedDaysCount}</span>
                 <span className="separator">/</span>
                 <span className="total">{goalDays}</span>
                 <span className="unit">{t('stats.days')}</span>
              </div>
           </div>
        </Card>
      </div>

      <div className="activity-main-grid">
         <Card className="calendar-card-v2">
            <div className="calendar-v2-header">
               <h3>{t('stats.month_calendar')}</h3>
               <div className="month-nav-v2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="nav-arrow"
                    aria-label={t('stats.prev_month', 'Previous month')}
                    onClick={handlePrevMonth}
                  >
                    <ArrowLeft size={18} />
                  </Button>
                  <div ref={monthPickerRef} className="month-display" style={{ position: 'relative' }}>
                     <button
                       type="button"
                       aria-expanded={showMonthPicker}
                       aria-haspopup="dialog"
                       onClick={() => setShowMonthPicker((open) => !open)}
                       style={{
                         display: 'inline-flex',
                         alignItems: 'center',
                         gap: '6px',
                         background: 'transparent',
                         border: 'none',
                         color: 'inherit',
                         font: 'inherit',
                         cursor: 'pointer',
                         padding: 0,
                       }}
                     >
                       <span className="current-month">{monthName}</span>
                       <span className="current-year">{yearNum}</span>
                       <ArrowLeft size={14} className="-rotate-90" />
                     </button>
                     
                     {showMonthPicker && (
                       <div className="month-picker-popup animate-pop-in">
                          <div className="year-selector">
                             {selectableYears.map((y) => (
                               <button
                                 key={y}
                                 type="button"
                                 className={`year-btn ${y === yearNum ? 'active' : ''}`}
                                 onClick={() => handleSelectYear(y)}
                               >
                                 {y}
                               </button>
                             ))}
                          </div>
                          <div className="months-grid">
                             {Array.from({ length: 12 }).map((_, i) => {
                               const d = new Date(2000, i, 1);
                               const mName = d.toLocaleDateString(i18n.language, { month: 'short' });
                               const isFutureMonth = yearNum > currentYear || (yearNum === currentYear && i > currentMonth);
                               return (
                                 <button
                                   key={i}
                                   type="button"
                                   disabled={isFutureMonth}
                                   className={`month-btn ${i === viewDate.getMonth() ? 'active' : ''}`}
                                   onClick={() => handleSelectMonth(i)}
                                 >
                                   {mName}
                                 </button>
                               );
                             })}
                          </div>
                       </div>
                     )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="nav-arrow"
                    aria-label={t('stats.next_month', 'Next month')}
                    onClick={handleNextMonth}
                    disabled={isCurrentMonth}
                  >
                    <ArrowLeft size={18} className="rotate-180" />
                  </Button>
               </div>
            </div>

            <div className={`calendar-v2-grid ${isFetching ? 'fetching' : ''}`}>
               {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(dayKey => (
                 <div key={dayKey} className="day-name-label">{t(`stats.weekdays_short.${dayKey}`)}</div>
               ))}
               {Array.from({ length: startOffset }).map((_, i) => (
                 <div key={`empty-${i}`} className="calendar-v2-day empty"></div>
               ))}
               {Array.from({ length: daysInMonth }).map((_, i) => {
                 const dayNum = i + 1;
                 const dateString = `${yearNum}-${String(viewDate.getMonth() + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                 
                 const activityForDay = activeStats.weeklyActivity.find((d) => d.date === dateString);
                 const isStudied = activityForDay && activityForDay.count > 0;
                 const isToday = isCurrentMonth && dayNum === new Date().getDate();
                 
                 return (
                   <div key={dayNum} className={`calendar-v2-day ${isStudied ? 'is-studied' : ''} ${isToday ? 'is-today' : ''}`}>
                     <span className="day-num-text">{dayNum}</span>
                     {isStudied && <div className="studied-dot">🌟</div>}
                   </div>
                 );
               })}
            </div>
            <div className="calendar-v2-legend">
               <div className="legend-item"><span className="indicator studied"></span> {t('stats.legend_studied')}</div>
               <div className="legend-item"><span className="indicator today"></span> {t('stats.legend_today')}</div>
            </div>
         </Card>

         <div className="activity-side-stats">

            <div className="stats-mini-grid">
              <Card className="fun-stat-card yellow">
                <div className="icon">🔥</div>
                <div className="text">
                    <span className="val">{activeStats.streak} {t('stats.days')}</span>
                    <span className="lab">{t('stats.best_streak')}</span>
                </div>
              </Card>
              <Card className="fun-stat-card purple">
                <div className="icon">⏰</div>
                <div className="text">
                    <span className="val">{Math.round(activeStats.totalTimeSpentMinutes)} {t('stats.minutes')}</span>
                    <span className="lab">{t('stats.total_time')}</span>
                </div>
              </Card>
            </div>

            <Card className="badges-card">
               <h4>{t('stats.monthly_badges')}</h4>
               <div className="badges-list">
                  <div className={`badge-item ${studiedDaysCount >= 5 ? 'earned' : 'locked'}`}>
                     <div className="badge-icon">🏅</div>
                     <span>{t('stats.badge_diligent')}</span>
                  </div>
                  <div className={`badge-item ${activeStats.streak >= 7 ? 'earned' : 'locked'}`}>
                     <div className="badge-icon">👑</div>
                     <span>{t('stats.badge_persistent')}</span>
                  </div>
                  <div className={`badge-item ${activeStats.peerlessEligible ? 'earned' : 'locked'}`}>
                     <div className="badge-icon">💎</div>
                     <span>{t('stats.badge_peerless')}</span>
                  </div>
               </div>
            </Card>
            
            {activeStats.weeklyActivity.some((d) => d.count > 0) && (
              <div className="recent-activity-list">
                <h4>{t('stats.recent_events')}</h4>
                {activeStats.weeklyActivity.filter((d) => d.count > 0).slice(-3).reverse().map((day, i: number) => (
                    <div key={i} className="activity-log-item">
                      <div className="log-icon">✨</div>
                      <div className="log-text">
                          <strong>{parseLocalDate(day.date).toLocaleDateString(i18n.language, { weekday: 'long' })}</strong>
                          <p>{t('stats.reviewed_text', { count: day.count })}</p>
                      </div>
                    </div>
                ))}
              </div>
            )}

            <Card className="daily-tip-card">
               <div className="tip-icon">💡</div>
               <div className="tip-content">
                  <h5>{t('stats.daily_tip_title')}</h5>
                  <p>{t('stats.daily_tip_text')}</p>
               </div>
            </Card>
         </div>
      </div>
    </div>
  );
};

export default ActivityDetail;
