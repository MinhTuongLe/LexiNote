import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  Settings as SettingsIcon, Languages, ChevronRight, Sparkles,
} from 'lucide-react';
import BackButton from '../../components/BackButton';
import Button from '../../components/Button';
import Card from '../../components/Card';
import CuteSelect from '../../components/CuteSelect';
import { useUpdateSettingsMutation, useGetSettingsQuery } from '../../store/apiSlice';
import { useCuteDialog } from '../../context/useCuteDialog';
import { getApiErrorMessage } from '../../utils/errorUtils';
import type { UpdateSettingsPayload } from '../../types';
import './SettingsPage.css';

interface SettingsPageProps {
  onBack: () => void;
}

const SettingsPage: React.FC<SettingsPageProps> = ({ onBack }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { data: settingsData, isLoading, isError, refetch } = useGetSettingsQuery();
  const [updateSettings] = useUpdateSettingsMutation();
  const { showAlert } = useCuteDialog();

  const isSoundEnabled = settingsData?.preferences?.soundEnabled ?? true;
  const isDarkTheme = settingsData?.preferences?.darkTheme ?? false;
  const remoteMonthlyGoal = settingsData?.learning?.monthlyGoalDays ?? 20;
  const currentLang = i18n?.language?.startsWith('vi') ? 'vi' : (i18n?.language || 'en');

  const [goalDraft, setGoalDraft] = useState<string | null>(null);
  const [goalError, setGoalError] = useState('');
  const goalTimerRef = useRef<number | null>(null);
  const pendingGoalRef = useRef<number | null>(null);
  const updateSettingsRef = useRef(updateSettings);

  useEffect(() => {
    updateSettingsRef.current = updateSettings;
  }, [updateSettings]);

  const displayedGoal = goalDraft ?? String(remoteMonthlyGoal);

  useEffect(() => {
    return () => {
      if (goalTimerRef.current !== null) {
        window.clearTimeout(goalTimerRef.current);
        goalTimerRef.current = null;
      }
      if (pendingGoalRef.current !== null) {
        const valueToFlush = pendingGoalRef.current;
        pendingGoalRef.current = null;
        void updateSettingsRef.current({ learning: { monthlyGoalDays: valueToFlush } });
      }
    };
  }, []);

  const saveSettings = async (payload: UpdateSettingsPayload): Promise<boolean> => {
    try {
      await updateSettings(payload).unwrap();
      return true;
    } catch (error: unknown) {
      showAlert(
        t('common.error'),
        getApiErrorMessage(error, t('settings.update_error', 'Failed to update settings')),
        'error',
      );
      return false;
    }
  };

  const handleLanguageChange = async (lng: string) => {
    const previousLang = currentLang;
    await i18n?.changeLanguage(lng);
    const saved = await saveSettings({ language: lng });
    if (!saved && previousLang && previousLang !== lng) {
      await i18n?.changeLanguage(previousLang);
    }
  };

  const handleMonthlyGoalChange = (rawValue: string) => {
    setGoalDraft(rawValue);
    if (goalTimerRef.current !== null) {
      window.clearTimeout(goalTimerRef.current);
      goalTimerRef.current = null;
    }
    pendingGoalRef.current = null;

    if (rawValue.trim() === '') {
      setGoalError(t('settings.monthly_goal_range_error', 'Please enter a value between 1 and 31.'));
      return;
    }

    const parsed = Number(rawValue);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 31) {
      setGoalError(t('settings.monthly_goal_range_error', 'Please enter a value between 1 and 31.'));
      return;
    }

    setGoalError('');
    pendingGoalRef.current = parsed;
    goalTimerRef.current = window.setTimeout(() => {
      goalTimerRef.current = null;
      pendingGoalRef.current = null;
      void saveSettings({ learning: { monthlyGoalDays: parsed } }).then(() => {
        setGoalDraft(null);
      });
    }, 500);
  };

  const langOptions = [
    { value: 'en', label: t('profile.lang_en') },
    { value: 'vi', label: t('profile.lang_vi') },
  ];

  return (
    <div className="settings-page">
      <div className="settings-back">
        <BackButton onClick={onBack} variant="outline" />
      </div>

      <Card className="settings-main-card">
        <div className="settings-hero">
          <div className="settings-icon-large">
            <SettingsIcon size={40} />
          </div>
          <h2>{t('settings.title')}</h2>
          <p>{t('profile.app_preferences')}</p>
        </div>

        {isLoading ? (
          <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px 0' }}>
            {t('common.loading')}
          </p>
        ) : isError ? (
          <div role="alert" style={{ textAlign: 'center', padding: '24px 0' }}>
            <p style={{ marginBottom: 12, color: 'var(--text-muted)' }}>
              {t('settings.load_error', 'Could not load your settings.')}
            </p>
            <Button variant="outline" onClick={() => refetch()}>
              {t('common.retry', 'Retry')}
            </Button>
          </div>
        ) : (
          <div className="settings-list">
            {/* App Preferences */}
            <div className="settings-group">
              <div className="settings-header">
                <Sparkles className="settings-icon" size={20} />
                <h4>{t('profile.app_preferences')}</h4>
              </div>
              <div className="settings-content">
                <div className="setting-item">
                  <div className="setting-label">
                    <span>{t('profile.sound_effects') || t('profile.minigame_sounds')}</span>
                    <p>{t('profile.sound_effects_desc') || t('profile.minigame_sounds_desc')}</p>
                  </div>
                  <label className="cute-switch">
                    <input
                      type="checkbox"
                      aria-label={t('profile.sound_effects') || t('profile.minigame_sounds')}
                      checked={isSoundEnabled}
                      onChange={(e) => {
                        void saveSettings({ soundEnabled: e.target.checked });
                      }}
                    />
                    <span className="slider"></span>
                  </label>
                </div>

                <div className="setting-item">
                  <div className="setting-label">
                    <span>{t('settings.dark_theme', 'Dark theme')}</span>
                    <p>{t('settings.dark_theme_desc', 'Switch between warm light mode and dark mode.')}</p>
                  </div>
                  <label className="cute-switch">
                    <input
                      type="checkbox"
                      aria-label={t('settings.dark_theme', 'Dark theme')}
                      checked={isDarkTheme}
                      onChange={(e) => {
                        void saveSettings({ darkTheme: e.target.checked });
                      }}
                    />
                    <span className="slider"></span>
                  </label>
                </div>

                <div className="setting-item">
                  <div className="setting-label">
                    <label htmlFor="settings-monthly-goal">{t('settings.monthly_goal_title', 'Monthly study goal')}</label>
                    <p>{t('settings.monthly_goal_desc', 'Number of active study days to target each month (1–31).')}</p>
                    {goalError && (
                      <p role="alert" style={{ color: 'var(--danger)', marginTop: 4, fontWeight: 600 }}>
                        {goalError}
                      </p>
                    )}
                  </div>
                  <input
                    id="settings-monthly-goal"
                    type="number"
                    aria-label={t('settings.monthly_goal_title', 'Monthly study goal')}
                    min={1}
                    max={31}
                    value={displayedGoal}
                    onChange={(event) => handleMonthlyGoalChange(event.target.value)}
                    onBlur={() => {
                      if (goalError) {
                        setGoalDraft(null);
                        setGoalError('');
                      }
                    }}
                    aria-invalid={Boolean(goalError)}
                    className="settings-cute-select"
                  />
                </div>

                <div className="setting-item">
                  <div className="setting-label">
                    <span>{t('profile.language')}</span>
                    <p>{t('profile.language_desc')}</p>
                  </div>
                  <CuteSelect
                    options={langOptions}
                    value={currentLang}
                    onChange={handleLanguageChange}
                    className="settings-cute-select"
                    align="right"
                  />
                </div>
              </div>
            </div>

            <div className="settings-divider"></div>

            {/* Language & Study Link */}
            <div
              className="settings-group clickable-group"
              onClick={() => navigate('/settings/language')}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  navigate('/settings/language');
                }
              }}
              role="button"
              tabIndex={0}
            >
              <div className="settings-header">
                <Languages className="settings-icon" size={20} />
                <h4>{t('settings.language_study_title') || 'Language & Study'}</h4>
                <ChevronRight className="group-arrow" size={20} />
              </div>
              <div className="settings-content">
                <p className="group-desc">{t('settings.language_study_desc') || 'Manage word categories and flashcard preferences'}</p>
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};

export default SettingsPage;
