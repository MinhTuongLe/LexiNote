import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, ChevronRight, ChevronLeft, X } from 'lucide-react';
import { useSelector } from 'react-redux';
import { useUpdateSettingsMutation } from '../../store/apiSlice';
import { useTranslation } from 'react-i18next';
import { useCuteDialog } from '../../context/useCuteDialog';
import { markGuideAsSeenLocal } from '../../utils/authUtils';
import Button from '../../components/Button';
import './WelcomePage.css';
import type { RootState } from '../../store';

const WELCOME_SLIDE_META = [
  { id: 'welcome', key: 'slide1', src: '/images/welcome_cover.png', alt: 'Welcome to LexiNote' },
  { id: 'library', key: 'slide2', src: '/images/library_cover.png', alt: 'Library Setup' },
  { id: 'study', key: 'slide3', src: '/images/study_cover.png', alt: 'Smart Study' },
  { id: 'game', key: 'slide4', src: '/images/game_cover.png', alt: 'Mini Games' },
] as const;

const WelcomePage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation('welcome');
  const { user } = useSelector((state: RootState) => state.auth);
  const { closeDialog, showAlert } = useCuteDialog();
  const [updateSettings] = useUpdateSettingsMutation();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isFinishing, setIsFinishing] = useState(false);

  // Guarantee that no lingering dialogs (such as welcome back) are displayed on the intro guide
  useEffect(() => {
    closeDialog();
  }, [closeDialog]);

  const handleFinish = async () => {
    if (isFinishing) return;
    setIsFinishing(true);

    try {
      const rawSettings = (user?.settings || {}) as Record<string, unknown> & {
        preferences?: { hasSeenGuide?: boolean };
      };
      const hasSeenRemotely = rawSettings.preferences?.hasSeenGuide === true || rawSettings.hasSeenGuide === true;
      if (!hasSeenRemotely) await updateSettings({ hasSeenGuide: true }).unwrap();
      markGuideAsSeenLocal(user);
      navigate('/dashboard', { replace: true });
    } catch {
      setIsFinishing(false);
      showAlert(t('error_title', 'Could not save your setup'), t('error_desc', 'Please try again.'), 'error');
    }
  };

  const handleNext = () => {
    if (currentSlide < WELCOME_SLIDE_META.length - 1) {
      setCurrentSlide(prev => prev + 1);
    } else {
      handleFinish();
    }
  };

  const handlePrev = () => {
    if (currentSlide > 0) {
      setCurrentSlide(prev => prev - 1);
    }
  };

  const activeSlide = WELCOME_SLIDE_META[currentSlide];

  return (
    <div className="welcome-page-container">
      <div className="welcome-page-card">
        
        <button className="welcome-page-skip" onClick={handleFinish} disabled={isFinishing}>
          {t('skip')} <X size={16} style={{ marginLeft: '4px' }} />
        </button>

        {/* Left Side: Dynamic Visual Pane */}
        <div className="welcome-visual-pane">
          {WELCOME_SLIDE_META.map((s, idx) => (
            <div key={s.id} className={`visual-scene-wrapper ${idx === currentSlide ? 'active' : ''} ${idx < currentSlide ? 'exit-left' : ''} ${idx > currentSlide ? 'exit-right' : ''}`}>
              <img src={s.src} alt={s.alt} className="welcome-image" />
            </div>
          ))}
        </div>

        {/* Right Side: Content Pane */}
        <div className="welcome-content-pane">
          <div className="welcome-text-area">
            <div className="welcome-tag animate-fade-in-up">{t(`${activeSlide.key}.tag`)}</div>
            <h1 className="welcome-title animate-fade-in-up delay-1">{t(`${activeSlide.key}.title`)}</h1>
            <p className="welcome-desc animate-fade-in-up delay-2">{t(`${activeSlide.key}.description`)}</p>
          </div>

          <div className="welcome-footer animate-fade-in-up delay-3">
            <div className="welcome-dots">
              {WELCOME_SLIDE_META.map((s, index) => (
                <button
                  type="button"
                  key={s.id} 
                  className={`dot ${index === currentSlide ? 'active' : ''}`}
                  aria-label={`${t('slide', 'Slide')} ${index + 1}`}
                  aria-current={index === currentSlide ? 'step' : undefined}
                  onClick={() => !isFinishing && setCurrentSlide(index)}
                />
              ))}
            </div>
            
            <div className="welcome-actions">
              <Button 
                variant="outline" 
                onClick={handlePrev} 
                disabled={currentSlide === 0 || isFinishing} 
                className={`w-btn-prev ${currentSlide === 0 ? 'invisible' : ''}`}
              >
                <ChevronLeft size={18} /> {t('prev')}
              </Button>
              
              <Button 
                variant="primary" 
                onClick={handleNext} 
                disabled={isFinishing} 
                className="w-btn-next"
              >
                {currentSlide === WELCOME_SLIDE_META.length - 1 ? (
                  <>{isFinishing ? t('processing') : t('start')} <Sparkles size={18} style={{ marginLeft: '6px' }}/></>
                ) : (
                  <>{t('next')} <ChevronRight size={18} style={{ marginLeft: '6px' }}/></>
                )}
              </Button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default WelcomePage;
