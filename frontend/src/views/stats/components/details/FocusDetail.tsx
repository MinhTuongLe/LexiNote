import React from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import Card from '../../../../components/Card';
import Button from '../../../../components/Button';
import type { StudyStats } from '../../../../types';

interface FocusDetailProps {
  stats: StudyStats;
}

const FocusDetail: React.FC<FocusDetailProps> = ({ stats }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const weakWordsCount = stats.weakestWords?.length || 0;

  return (
    <div className="detail-view animate-slide-up focus-zone-view">
      <Card className="focus-hero-card orange-gradient">
         <div className="focus-header-main">
            <div className="focus-icon-big">
              <span>🎯</span>
              <div className="scan-line"></div>
            </div>
            <div className="focus-text">
               <h2>{t('stats.focus_zone_title')}</h2>
               <p>{t('stats.focus_desc')}</p>
            </div>
         </div>
         <div className="focus-summary-stats">
            <div className="summary-item">
               <span className="val">{weakWordsCount}</span>
               <span className="lab">{t('stats.weak_words_count')}</span>
            </div>
         </div>
      </Card>

      <div className="weak-words-expanded-list">
         {weakWordsCount > 0 ? (
           stats.weakestWords.map((w, i: number) => {
             const totalAttempts = (w.correctCount ?? 0) + w.wrongCount;
             const accuracyRatio = totalAttempts > 0 ? (w.correctCount ?? 0) / totalAttempts : 0;
             const easeBonus = w.easeFactor ? Math.min(25, Math.max(0, ((w.easeFactor - 1.3) / 1.2) * 25)) : 0;
             const confidence = totalAttempts > 0
               ? Math.round(Math.min(95, Math.max(10, accuracyRatio * 75 + easeBonus)))
               : Math.max(100 - w.wrongCount * 10, 10);
             let priority = 'mild';
             if (w.wrongCount > 5 || confidence < 35) priority = 'critical';
             else if (w.wrongCount >= 3 || confidence < 60) priority = 'warning';

             const targetUrl = w.wordId ? `/study?mode=weak&wordId=${w.wordId}` : '/study?mode=weak';

             return (
               <Card key={w.wordId ?? `${w.word}-${i}`} className={`weak-word-card-v2 animate-pop-in ${priority}`} style={{ animationDelay: `${i * 0.1}s` }} onClick={() => navigate(targetUrl)}>
                  <div className="word-main-info">
                     <div className="word-title-row">
                        <strong>{w.word}</strong>
                     </div>
                     <span>{w.meaning}</span>
                  </div>
                  <div className="confidence-section">
                     <div className="conf-label">
                        <span>{t('stats.confidence_level')}</span>
                        <span>{confidence}%</span>
                     </div>
                     <div className="conf-track">
                        <div className="conf-fill" style={{ width: `${confidence}%` }}></div>
                     </div>
                  </div>
                  <div className="card-actions-v2">
                     <div className="error-badge">
                        <span className="num">{w.wrongCount}</span>
                        <span className="lab">{t('stats.error_count')}</span>
                     </div>
                  </div>
               </Card>
             );
           })
         ) : (
           <div className="empty-focus">
              <p>✨ {t('stats.no_weak_words_congrats')}</p>
           </div>
         )}
      </div>

      <div className="focus-actions">
         <Button className="focus-practice-btn" disabled={weakWordsCount === 0} onClick={() => navigate('/study?mode=weak')}>
            {t('stats.action_practice_weak')}
         </Button>
         <p className="focus-tip-text">💡 {t('stats.focus_tip')}</p>
      </div>
    </div>
  );
};

export default FocusDetail;
