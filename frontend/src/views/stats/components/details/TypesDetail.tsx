import React from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import Card from '../../../../components/Card';
import { getTypeLabel } from '../../../../utils/wordUtils';
import type { RootState } from '../../../../store';
import type { StudyStats } from '../../../../types';

interface TypesDetailProps {
  stats: StudyStats;
}

const TYPE_ICONS: Record<string, string> = {
  noun: '🍎',
  verb: '🏃',
  adjective: '✨',
  adj: '✨',
  adverb: '⚡',
  adv: '⚡',
  preposition: '🔗',
  conjunction: '🧩',
  phrasal_verb: '🚀',
  idiom: '🎭',
  phrase: '💬',
  noun_phrase: '📦',
  verb_phrase: '⚙️',
  other: '🔖',
};

const TypesDetail: React.FC<TypesDetailProps> = ({ stats }) => {
  const { t } = useTranslation();
  const userSettings = useSelector((state: RootState) => state.auth.user?.settings);

  const sortedTypes = [...stats.typesBreakdown].sort((a, b) => {
    const masteredRatioA = a.total > 0 ? a.mastered / a.total : 0;
    const masteredRatioB = b.total > 0 ? b.mastered / b.total : 0;
    if (masteredRatioB !== masteredRatioA) return masteredRatioB - masteredRatioA;

    const learningRatioA = a.total > 0 ? a.learning / a.total : 0;
    const learningRatioB = b.total > 0 ? b.learning / b.total : 0;
    if (learningRatioB !== learningRatioA) return learningRatioB - learningRatioA;

    return b.total - a.total;
  });

  return (
    <div className="detail-view animate-slide-up types-analysis-view">
      <div className="types-top-row">
        <Card className="types-hero-card purple-gradient">
           <div className="types-header-main">
              <div className="types-icon-big">📊</div>
              <div className="types-text">
                 <h2>{t('stats.types_analysis_title')}</h2>
                 <p>{t('stats.types_desc')}</p>
              </div>
           </div>
        </Card>
        <Card className="types-summary-card">
           <p>{t('stats.category_summary', { count: sortedTypes.length })}</p>
           {sortedTypes.length > 0 && (stats.masteredCount > 0 || stats.learningCount > 0) ? (
             <div className="top-category-highlight">
                <span>{t('stats.top_strength')}:</span>
                <strong>{getTypeLabel(sortedTypes[0].type, t, userSettings)}</strong>
             </div>
           ) : (
             <div className="top-category-highlight">
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  {t('stats.start_learning_for_analysis', 'Start studying to see an analysis of your lexical strengths! 🚀')}
                </span>
             </div>
           )}
        </Card>
      </div>

      <div className="types-insights-grid">
         {sortedTypes.map((type, i: number) => {
           const safeTotal = Math.max(type.total, 1);
           const masteredPercent = type.total > 0 ? (type.mastered / safeTotal) * 100 : 0;
           const learningPercent = type.total > 0 ? (type.learning / safeTotal) * 100 : 0;
           const newPercent = type.total > 0 ? (type.new / safeTotal) * 100 : 0;
           
           const isMaster = masteredPercent > 80;

           return (
             <Card key={type.type} className={`type-insight-card-v2 animate-pop-in ${isMaster ? 'master' : ''}`} style={{ animationDelay: `${i * 0.1}s` }}>
                <div className="type-card-header">
                   <div className="type-icon-circle">
                      {TYPE_ICONS[type.type.toLowerCase()] || '📚'}
                   </div>
                   <div className="type-name-info">
                      <h4>{getTypeLabel(type.type, t, userSettings)}</h4>
                      <span>{type.total} {t('stats.total_words')}</span>
                   </div>
                   {isMaster && (
                      <span className="status-tag master">
                         {t('stats.status_master')}
                      </span>
                   )}
                </div>

                <div className="type-mastery-section">
                   <div className="mastery-labels">
                      <span>{t('stats.type_mastery_label')}</span>
                      <span>{Math.round(masteredPercent)}%</span>
                   </div>
                   <div className="multi-segment-bar">
                      <div className="segment mastered" style={{ width: `${masteredPercent}%` }}></div>
                      <div className="segment learning" style={{ width: `${learningPercent}%` }}></div>
                      <div className="segment new" style={{ width: `${newPercent}%` }}></div>
                   </div>
                   <div className="segment-legend">
                      <div className="leg-item"><span className="dot mastered"></span> {type.mastered}</div>
                      <div className="leg-item"><span className="dot learning"></span> {type.learning}</div>
                      <div className="leg-item"><span className="dot new"></span> {type.new}</div>
                   </div>
                </div>
             </Card>
           );
         })}
      </div>
    </div>
  );
};

export default TypesDetail;
