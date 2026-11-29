import React from 'react';
import { useTranslation } from 'react-i18next';
import { useGetStudyStatsQuery } from '../../store/apiSlice';
import BackButton from '../../components/BackButton';
import Card from '../../components/Card';
import { TrendingUp } from 'lucide-react';
import Button from '../../components/Button';
import { useNavigate } from 'react-router-dom';
import './StatsPage.css';

import StatsSkeleton from './StatsSkeleton';

// Dashboard Components
import StreakCard from './components/dashboard/StreakCard';
import OverviewCard from './components/dashboard/OverviewCard';
import WeeklyActivityChart from './components/dashboard/WeeklyActivityChart';
import LearningProgress from './components/dashboard/LearningProgress';
import WeakWordsList from './components/dashboard/WeakWordsList';
import CategoryInsights from './components/dashboard/CategoryInsights';
import AchievementsSection from './components/dashboard/AchievementsSection';
import LeaderboardSection from './components/dashboard/LeaderboardSection';

// Detail Components
import ActivityDetail from './components/details/ActivityDetail';
import PerformanceDetail from './components/details/PerformanceDetail';
import MasteryDetail from './components/details/MasteryDetail';
import FocusDetail from './components/details/FocusDetail';
import TypesDetail from './components/details/TypesDetail';

interface StatsPageProps {
  onBack: () => void;
  detail?: 'activity' | 'performance' | 'mastery' | 'focus' | 'types';
}

const StatsPage: React.FC<StatsPageProps> = ({ onBack, detail }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isActivityDetail = detail === 'activity';
  const { data: stats, isLoading, isError, refetch } = useGetStudyStatsQuery(undefined, {
    skip: isActivityDetail,
  });
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    if (stats) {
      // Small delay to ensure render is complete before triggering animations
      const timer = setTimeout(() => setMounted(true), 100);
      return () => clearTimeout(timer);
    }
  }, [stats]);

  if (isActivityDetail) {
    return (
      <div className="stats-page detail-mode">
        <div className="page-back-wrapper" style={{ display: 'flex', alignItems: 'center', marginBottom: '16px' }}>
          <BackButton onClick={onBack} />
        </div>
        <header className="stats-header">
          <h1>{t('stats.activity_diary')}</h1>
        </header>
        <ActivityDetail />
      </div>
    );
  }

  if (isLoading) {
    return <StatsSkeleton />;
  }

  if (isError) {
    return (
      <div className="stats-page empty">
        <Card className="empty-stats-card" role="alert">
          <TrendingUp size={48} />
          <h2>{t('common.error')}</h2>
          <p>{t('stats.load_error', 'Could not load your study statistics.')}</p>
          <Button variant="outline" onClick={() => refetch()}>{t('common.retry', 'Retry')}</Button>
        </Card>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="stats-page empty">
        <Card className="empty-stats-card">
          <TrendingUp size={48} />
          <h2>{t('stats.title')}</h2>
          <p>{t('stats.no_data')}</p>
        </Card>
      </div>
    );
  }

  // Render Detail Views
  if (detail) {
    let content = null;
    let title = "";

    switch (detail) {
      case 'performance':
        title = t('stats.performance_title');
        content = <PerformanceDetail stats={stats} />;
        break;
      case 'mastery':
        title = t('stats.mastery_garden_title');
        content = <MasteryDetail stats={stats} />;
        break;
      case 'focus':
        title = t('stats.focus_zone_title');
        content = <FocusDetail stats={stats} />;
        break;
      case 'types':
        title = t('stats.types_analysis_title');
        content = <TypesDetail stats={stats} />;
        break;
    }

    return (
      <div className="stats-page detail-mode">
        <div className="page-back-wrapper" style={{ display: 'flex', alignItems: 'center', marginBottom: '16px' }}>
          <BackButton onClick={onBack} />
        </div>
        <header className="stats-header">
          <h1>{title}</h1>
        </header>
        {content}
      </div>
    );
  }

  return (
    <div className="stats-page">
      <div className="stats-grid-top">
        <StreakCard 
          streak={stats.streak} 
          mounted={mounted} 
          onClick={() => navigate('/stats/activity')} 
        />

        <OverviewCard 
          stats={stats} 
          mounted={mounted} 
          onClick={() => navigate('/stats/performance')} 
        />
      </div>

      <div className="stats-sections">
        <WeeklyActivityChart 
          weeklyActivity={stats.weeklyActivity} 
          mounted={mounted} 
          onClick={() => navigate('/stats/activity')} 
        />

        <div className="stats-row">
          <div className="stats-col-left">
            <LearningProgress 
              stats={stats} 
              mounted={mounted} 
              onClick={() => navigate('/stats/mastery')} 
            />

            <WeakWordsList 
              weakestWords={stats.weakestWords} 
              mounted={mounted} 
              onClick={() => navigate('/stats/focus')} 
            />
          </div>

          <CategoryInsights 
            typesBreakdown={stats.typesBreakdown} 
            mounted={mounted} 
            onClick={() => navigate('/stats/types')} 
          />
        </div>

        <AchievementsSection mounted={mounted} />
        <LeaderboardSection mounted={mounted} />
      </div>
    </div>
  );
};

export default StatsPage;
