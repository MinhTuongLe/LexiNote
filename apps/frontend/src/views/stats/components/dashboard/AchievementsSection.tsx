import React from 'react';
import { useTranslation } from 'react-i18next';
import Card from '../../../../components/Card';
import Button from '../../../../components/Button';
import { Award, Lock, CheckCircle2 } from 'lucide-react';
import { useGetUserAchievementsQuery, useUnlockAchievementMutation } from '../../../../store/apiSlice';
import { mapAchievement } from '../../achievementUtils';
import './AchievementsSection.css';

interface AchievementsSectionProps {
  mounted?: boolean;
}

export const AchievementsSection: React.FC<AchievementsSectionProps> = ({ mounted }) => {
  const { t } = useTranslation();
  const { data: userAchievementsData, isLoading, isError, refetch } = useGetUserAchievementsQuery();
  const [unlockAchievementApi] = useUnlockAchievementMutation();
  const attemptedUnlockIdsRef = React.useRef<Set<string>>(new Set());

  const achievements = React.useMemo(
    () => (userAchievementsData?.achievements || []).map(mapAchievement),
    [userAchievementsData?.achievements],
  );

  React.useEffect(() => {
    achievements.forEach((a) => {
      if (!a.unlocked && a.progress >= a.target && !attemptedUnlockIdsRef.current.has(a.id)) {
        attemptedUnlockIdsRef.current.add(a.id);
        void unlockAchievementApi(a.id).unwrap().catch(() => {
          attemptedUnlockIdsRef.current.delete(a.id);
        });
      }
    });
  }, [achievements, unlockAchievementApi]);

  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  if (isLoading) {
    return (
      <Card className="achievements-section-card">
        <p>{t('stats.achievements_loading', 'Loading achievements...')}</p>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card className="achievements-section-card" role="alert">
        <p>{t('stats.achievements_error', 'Unable to load achievements.')}</p>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          {t('common.retry', 'Retry')}
        </Button>
      </Card>
    );
  }

  return (
    <Card className={`achievements-section-card ${mounted ? 'mounted' : ''}`}>
      <div className="achievements-header">
        <div className="achievements-title-group">
          <Award size={22} className="achievements-title-icon" />
          <h3 className="achievements-title">{t('stats.achievements_title', 'Achievements & Badges')}</h3>
        </div>
        <span className="achievements-count-pill">
          {t('stats.achievements_unlocked_count', {
            unlocked: unlockedCount,
            total: achievements.length,
            defaultValue: `${unlockedCount} / ${achievements.length} Unlocked`,
          })}
        </span>
      </div>

      <div className="achievements-grid">
        {achievements.map((item) => (
          <div
            key={item.id}
            className={`achievement-badge-card ${item.unlocked ? 'unlocked' : 'locked'}`}
            style={item.unlocked ? { background: item.badgeColor } : undefined}
          >
            <div className="achievement-badge-top">
              <span className="achievement-badge-icon">{item.icon}</span>
              <div className="achievement-badge-info">
                <div className="achievement-badge-name-row">
                  <h4 className="achievement-badge-name">
                    {t(`stats.achievements.${item.id}.title`, item.title)}
                  </h4>
                  {item.unlocked ? (
                    <CheckCircle2 size={16} className="achievement-status-unlocked" />
                  ) : (
                    <Lock size={14} className="achievement-status-locked" />
                  )}
                </div>
                <p className="achievement-badge-desc">
                  {t(`stats.achievements.${item.id}.desc`, item.desc)}
                </p>
              </div>
            </div>

            <div className="achievement-progress-wrap">
              <div className="achievement-progress-header">
                <span>{t('stats.achievements_progress', 'Progress')}</span>
                <span>{item.current} / {item.target}</span>
              </div>
              <div className="achievement-progress-track">
                <div
                  className="achievement-progress-fill"
                  style={{ width: `${item.progressPercent}%` }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
};

export default AchievementsSection;
