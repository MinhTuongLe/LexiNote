import React from 'react';
import { useTranslation } from 'react-i18next';
import Card from '../../../../components/Card';
import i18n from '../../../../i18n';
import type { StudyStats } from '../../../../types';

interface PerformanceDetailProps {
  stats: StudyStats;
}

const PerformanceDetail: React.FC<PerformanceDetailProps> = ({ stats }) => {
  const { t } = useTranslation();
  const accuracy = stats.accuracy || 0;
  const ease = stats.averageEaseFactor || 0;
  const totalSessions = stats.totalSessions || 0; 
  const accuracyChange = stats.accuracyChange;
  const nextMilestone = stats.nextMilestone || 100;
  
  let feedback = t('stats.performance_feedback_keep_going');
  if (accuracy > 90) feedback = t('stats.performance_feedback_great');
  else if (accuracy > 75) feedback = t('stats.performance_feedback_good');

  return (
    <div className="detail-view animate-slide-up performance-view">
      <div className="performance-hero-grid">
         <Card className="gauge-card">
            <div className="gauge-container">
               <svg viewBox="0 0 100 100" className="gauge-svg">
                  <circle cx="50" cy="50" r="45" className="gauge-bg" />
                  <circle 
                    cx="50" cy="50" r="45" 
                    className="gauge-progress" 
                    style={{ strokeDasharray: `${accuracy * 2.83} 283` }}
                  />
                  <text x="50" y="50" className="gauge-text">{accuracy}%</text>
               </svg>
            </div>
            <div className="gauge-info">
                <div className="accuracy-label-row">
                   <h4>{t('stats.accuracy_score')}</h4>
                   {accuracyChange !== null && accuracyChange !== undefined && (
                     <span className={`comparison-badge ${accuracyChange >= 0 ? 'pos' : 'neg'}`}>
                       {accuracyChange >= 0 ? '+' : ''}{accuracyChange}% {t('stats.vs_last_week')}
                     </span>
                   )}
                </div>
               <p>{t('stats.accuracy_desc')}</p>
               
               <div className="accuracy-trend-mini">
                  {(stats.accuracyByDay || stats.weeklyActivity.map((day) => ({ date: day.date, accuracy: day.count > 0 ? accuracy : 0 }))).map((day) => {
                     const [y, m, d] = day.date.split('-').map(Number);
                     const localDate = new Date(y, (m || 1) - 1, d || 1);
                     const dayLabel = localDate.toLocaleDateString(i18n.language, { weekday: 'short' });
                     const fullLabel = localDate.toLocaleDateString(i18n.language, { weekday: 'short', month: 'short', day: 'numeric' });
                     const clamped = Math.round(Math.max(0, Math.min(100, day.accuracy)));
                     return (
                       <div
                         key={day.date}
                         className="trend-bar-wrapper"
                         title={`${fullLabel}: ${clamped}%`}
                         aria-label={`${fullLabel}: ${clamped}%`}
                       >
                          <div
                             className="trend-bar"
                             style={{ height: `${clamped}%` }}
                          ></div>
                          <span className="trend-day-label" style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: 4 }}>{dayLabel}</span>
                       </div>
                     );
                  })}
               </div>
            </div>
         </Card>

         <Card className="feedback-card blue-gradient">
            <div className="feedback-content">
               <div className="quote-icon">✨</div>
               <p>{feedback}</p>
               <div className="next-goal">
                  <span>{t('stats.next_milestone')}: <strong>{nextMilestone}%</strong></span>
               </div>
            </div>
         </Card>
      </div>

      <div className="performance-stats-grid">
         <Card className="stat-meter-card">
            <div className="meter-header">
               <div className="icon">🚀</div>
               <div className="text">
                  <h4>{t('stats.average_ease_title')}</h4>
                  <p>{t('stats.ease_desc')}</p>
               </div>
            </div>
            <div className="meter-container">
               <div className="meter-labels">
                  <span>{t('stats.hard')}</span>
                  <span>{t('stats.easy')}</span>
               </div>
               <div className="meter-track">
                  <div className="meter-fill" style={{ width: `${Math.min(100, Math.max(0, (ease / 5) * 100))}%` }}></div>
                  <div className="meter-pointer" style={{ left: `${Math.min(100, Math.max(0, (ease / 5) * 100))}%` }}></div>
               </div>
            </div>
         </Card>

         <Card className="stat-meter-card">
            <div className="meter-header">
               <div className="icon">⏱️</div>
               <div className="text">
                  <h4>{t('stats.time_efficiency')}</h4>
                  <p>{t('stats.time_desc')}</p>
               </div>
            </div>
            <div className="big-time-display">
               <span className="value">{Math.round(stats.totalTimeSpentMinutes)}</span>
               <span className="unit">{t('stats.minutes')}</span>
            </div>
         </Card>
      </div>

      <div className="performance-mini-row">
         <Card className="mini-info-card">
            <div className="icon">🎯</div>
            <div className="data">
               <span className="val">{totalSessions}</span>
               <span className="lab">{t('stats.session_count')}</span>
            </div>
         </Card>
         <Card className="mini-info-card">
            <div className="icon">⚡</div>
            <div className="data">
               <span className="val">{accuracy > 80 ? t('stats.learning_speed_fast') : t('stats.learning_speed_normal')}</span>
               <span className="lab">{t('stats.learning_speed')}</span>
            </div>
         </Card>
         <Card className="mini-info-card">
            <div className="icon">🧠</div>
            <div className="data">
                <span className="val">{totalSessions > 0 ? Math.round(stats.totalTimeSpentMinutes / totalSessions) : 0}m</span>
               <span className="lab">{t('stats.focus_time')}</span>
            </div>
         </Card>
      </div>
    </div>
  );
};

export default PerformanceDetail;
