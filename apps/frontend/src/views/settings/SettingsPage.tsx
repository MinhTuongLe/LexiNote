import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Settings as SettingsIcon,
  Languages,
  ChevronRight,
  Sparkles,
  KeyRound,
  Eye,
  EyeOff,
  ExternalLink,
  Trash2,
  Check,
  ShieldCheck,
  Puzzle,
  Download,
} from 'lucide-react';
import BackButton from '../../components/BackButton';
import Button from '../../components/Button';
import Card from '../../components/Card';
import CuteSelect from '../../components/CuteSelect';
import ExtensionGuideModal from '../../components/ExtensionGuideModal';
import { useUpdateSettingsMutation, useGetSettingsQuery } from '../../store/apiSlice';
import { useCuteDialog } from '../../context/useCuteDialog';
import { getApiErrorMessage } from '../../utils/errorUtils';
import {
  GEMINI_MODELS,
  GOOGLE_AI_STUDIO_URL,
  clearStoredGeminiApiKey,
  getStoredGeminiApiKey,
  getStoredGeminiModel,
  isGeminiModel,
  isLikelyValidGeminiApiKey,
  maskGeminiApiKey,
  setStoredGeminiApiKey,
  setStoredGeminiModel,
} from '../../utils/aiSettings';
import { getInstalledExtensionVersion } from '../../utils/extensionUtils';
import type { GeminiModel, UpdateSettingsPayload } from '../../types';
import './SettingsPage.css';

interface SettingsPageProps {
  onBack: () => void;
}

const SettingsPage: React.FC<SettingsPageProps> = ({ onBack }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const highlightAiSection = searchParams.get('section') === 'ai';
  const fromAiExtract = searchParams.get('from') === 'ai-extract';
  const aiSectionRef = useRef<HTMLDivElement | null>(null);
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

  // Local BYOK Gemini API Key & Model state (stored strictly in browser localStorage)
  const [savedGeminiKey, setSavedGeminiKey] = useState<string>(() => getStoredGeminiApiKey());
  const [geminiKeyDraft, setGeminiKeyDraft] = useState<string>(() => getStoredGeminiApiKey());
  const [geminiModel, setGeminiModel] = useState<GeminiModel>(() => getStoredGeminiModel());
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [hasGeminiKeyError, setHasGeminiKeyError] = useState(false);
  const [geminiKeyFeedback, setGeminiKeyFeedback] = useState<
    { type: 'saved'; masked: string } | { type: 'cleared' } | null
  >(null);
  const [isExtensionGuideOpen, setIsExtensionGuideOpen] = useState(false);
  const installedExtensionVersion = getInstalledExtensionVersion();

  useEffect(() => {
    updateSettingsRef.current = updateSettings;
  }, [updateSettings]);

  useEffect(() => {
    if (!highlightAiSection || isLoading) return;
    aiSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [highlightAiSection, isLoading]);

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

  const handleSaveGeminiKey = () => {
    const trimmed = geminiKeyDraft.trim();
    if (!isLikelyValidGeminiApiKey(trimmed)) {
      setGeminiKeyFeedback(null);
      setHasGeminiKeyError(true);
      return;
    }

    setStoredGeminiApiKey(trimmed);
    setSavedGeminiKey(trimmed);
    setGeminiKeyDraft(trimmed);
    setHasGeminiKeyError(false);
    setGeminiKeyFeedback({ type: 'saved', masked: maskGeminiApiKey(trimmed) });
  };

  const handleClearGeminiKey = () => {
    clearStoredGeminiApiKey();
    setSavedGeminiKey('');
    setGeminiKeyDraft('');
    setShowGeminiKey(false);
    setHasGeminiKeyError(false);
    setGeminiKeyFeedback({ type: 'cleared' });
  };

  const handleGeminiModelChange = (value: string) => {
    if (!isGeminiModel(value)) return;
    setGeminiModel(value);
    setStoredGeminiModel(value);
  };

  const langOptions = [
    { value: 'en', label: t('profile.lang_en') },
    { value: 'vi', label: t('profile.lang_vi') },
  ];

  const geminiModelOptions = GEMINI_MODELS.map((option) => ({
    value: option.value,
    label: t(option.labelKey, option.defaultLabel),
  }));

  const isGeminiKeyConfigured = savedGeminiKey.length > 0;
  const isGeminiKeyUnchanged = geminiKeyDraft.trim() === savedGeminiKey;
  const geminiKeyErrorMessage = hasGeminiKeyError
    ? t(
        'settings.ai_key_invalid_error',
        'Please enter a valid Gemini API key (at least 20 characters, no spaces).',
      )
    : '';
  const geminiKeyFeedbackMessage =
    geminiKeyFeedback?.type === 'saved'
      ? t('settings.ai_key_saved_msg', {
          masked: geminiKeyFeedback.masked,
          defaultValue: `Gemini API key saved locally in your browser (${geminiKeyFeedback.masked}).`,
        })
      : geminiKeyFeedback?.type === 'cleared'
        ? t('settings.ai_key_cleared_msg', 'Personal Gemini API key removed from this browser.')
        : '';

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
          <p>{t('settings.page_subtitle', 'Customize study preferences, personal AI key, and tools')}</p>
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

            {/* BYOK Gemini AI Configuration */}
            <div
              ref={aiSectionRef}
              id="settings-ai-byok"
              className={`settings-group ${highlightAiSection ? 'settings-group-highlighted' : ''}`}
              data-testid="settings-ai-byok-section"
            >
              <div className="settings-header">
                <KeyRound className="settings-icon" size={20} />
                <h4>{t('settings.ai_settings_title', 'AI & Gemini API Key (BYOK)')}</h4>
                <span
                  className={`ai-status-pill ${isGeminiKeyConfigured ? 'configured' : 'unconfigured'}`}
                >
                  {isGeminiKeyConfigured
                    ? t('settings.ai_status_configured', 'Key saved')
                    : t('settings.ai_status_not_configured', 'Not configured')}
                </span>
              </div>

              <div className="settings-content">
                <p className="ai-settings-intro">
                  {t(
                    'settings.ai_settings_desc',
                    'Use your own free Gemini API key for smarter contextual vocabulary extraction.',
                  )}
                </p>

                <div className="ai-key-box">
                  <div className="ai-key-field">
                    <label htmlFor="settings-gemini-api-key" className="ai-key-label">
                      {t('settings.ai_api_key_label', 'Personal Gemini API Key')}
                    </label>
                    <div className="ai-key-input-row">
                      <input
                        id="settings-gemini-api-key"
                        type={showGeminiKey ? 'text' : 'password'}
                        className="ai-key-input"
                        value={geminiKeyDraft}
                        onChange={(event) => {
                          setGeminiKeyDraft(event.target.value);
                          if (hasGeminiKeyError) setHasGeminiKeyError(false);
                          if (geminiKeyFeedback) setGeminiKeyFeedback(null);
                        }}
                        placeholder={t(
                          'settings.ai_api_key_placeholder',
                          'Paste your Gemini API key (AIza...)',
                        )}
                        autoComplete="off"
                        spellCheck={false}
                        aria-invalid={hasGeminiKeyError}
                      />
                      <button
                        type="button"
                        className="ai-key-visibility-btn"
                        onClick={() => setShowGeminiKey((prev) => !prev)}
                        aria-label={
                          showGeminiKey
                            ? t('settings.ai_hide_key', 'Hide API key')
                            : t('settings.ai_show_key', 'Show API key')
                        }
                      >
                        {showGeminiKey ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  {geminiKeyErrorMessage && (
                    <p role="alert" className="ai-key-message error">
                      {geminiKeyErrorMessage}
                    </p>
                  )}

                  {geminiKeyFeedbackMessage && (
                    <p role="status" className="ai-key-message success">
                      {geminiKeyFeedbackMessage}
                    </p>
                  )}

                  <div className="ai-key-actions">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={handleSaveGeminiKey}
                      disabled={!geminiKeyDraft.trim() || isGeminiKeyUnchanged}
                    >
                      <Check size={15} />
                      {t('settings.ai_save_key', 'Save Key')}
                    </Button>
                    {isGeminiKeyConfigured && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleClearGeminiKey}
                      >
                        <Trash2 size={15} />
                        {t('settings.ai_clear_key', 'Remove Key')}
                      </Button>
                    )}
                    {fromAiExtract && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => navigate('/dashboard?open=ai-extract')}
                      >
                        <Sparkles size={15} />
                        {t('settings.ai_return_to_extract', 'Return to AI Extract')}
                      </Button>
                    )}
                    <a
                      href={GOOGLE_AI_STUDIO_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ai-studio-link"
                    >
                      {t('settings.ai_get_key_link', 'Get a free API key from Google AI Studio')}
                      <ExternalLink size={14} />
                    </a>
                  </div>

                  <p className="ai-privacy-note">
                    <ShieldCheck size={15} className="ai-privacy-icon" />
                    <span>
                      {t(
                        'settings.ai_api_key_privacy_note',
                        'Stored locally in your browser (localStorage) only — never saved on LexiNote servers or written to logs.',
                      )}
                    </span>
                  </p>
                </div>

                <div className="setting-item ai-model-setting-item">
                  <div className="setting-label">
                    <span>{t('settings.ai_model_label', 'Gemini Model')}</span>
                    <p>
                      {t(
                        'settings.ai_model_desc',
                        'Choose which Gemini model to use when extracting vocabulary with your key.',
                      )}
                    </p>
                  </div>
                  <CuteSelect
                    options={geminiModelOptions}
                    value={geminiModel}
                    onChange={handleGeminiModelChange}
                    className="settings-cute-select ai-model-select"
                    align="right"
                  />
                </div>
              </div>
            </div>

            <div className="settings-divider"></div>

            {/* Chrome Extension (Free Companion) */}
            <div className="settings-group" data-testid="settings-extension-section">
              <div className="settings-header">
                <Puzzle className="settings-icon" size={20} />
                <h4>{t('settings.ext_section_title', 'Chrome Extension (Free)')}</h4>
                <span
                  className={`ai-status-pill ${installedExtensionVersion ? 'configured' : 'unconfigured'}`}
                >
                  {installedExtensionVersion
                    ? t('settings.ext_connected_badge', {
                        version: installedExtensionVersion,
                        defaultValue: `Connected (v${installedExtensionVersion})`,
                      })
                    : t('settings.ext_free_badge', '100% Free')}
                </span>
              </div>
              <div className="settings-content">
                <div className="setting-item ext-settings-item">
                  <div className="setting-label">
                    <span>
                      {t('settings.ext_section_subtitle', 'Capture vocabulary on any webpage')}
                    </span>
                    <p>
                      {t(
                        'settings.ext_section_desc',
                        'Highlight English words or passages anywhere to save with context, run BYOK Gemini AI extraction, and review due flashcards from your Chrome toolbar.',
                      )}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsExtensionGuideOpen(true)}
                  >
                    <Download size={15} />
                    {installedExtensionVersion
                      ? t('settings.ext_manage_btn', 'Guide & Sync')
                      : t('settings.ext_install_btn', 'Install Guide')}
                  </Button>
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

      {isExtensionGuideOpen && (
        <ExtensionGuideModal
          isOpen={isExtensionGuideOpen}
          onClose={() => setIsExtensionGuideOpen(false)}
        />
      )}
    </div>
  );
};

export default SettingsPage;
