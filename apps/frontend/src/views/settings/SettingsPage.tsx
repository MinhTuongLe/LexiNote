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
  Zap,
  Smartphone,
  Bell,
} from 'lucide-react';
import BackButton from '../../components/BackButton';
import Button from '../../components/Button';
import Card from '../../components/Card';
import CuteSelect from '../../components/CuteSelect';
import ExtensionGuideModal from '../../components/ExtensionGuideModal';
import PwaInstallGuideModal from '../../components/PwaInstallGuideModal';
import {
  useUpdateSettingsMutation,
  useGetSettingsQuery,
  useTestAiKeyMutation,
} from '../../store/apiSlice';
import { useCuteDialog } from '../../context/useCuteDialog';
import { getApiErrorMessage } from '../../utils/errorUtils';
import {
  AI_PROVIDERS,
  clearStoredAiApiKey,
  getAiProviderConfig,
  getStoredAiApiKey,
  getStoredAiModel,
  getStoredAiProvider,
  isAiProvider,
  isLikelyValidAiApiKey,
  isModelValidForProvider,
  maskAiApiKey,
  setStoredAiApiKey,
  setStoredAiModel,
  setStoredAiProvider,
} from '../../utils/aiSettings';
import {
  LATEST_EXTENSION_VERSION,
  getInstalledExtensionVersion,
  isExtensionUpdateAvailable,
} from '../../utils/extensionUtils';
import {
  isIosDevice,
  isStandalonePwa,
  subscribePwaInstallPrompt,
  triggerPwaInstall,
  type BeforeInstallPromptEvent,
} from '../../utils/pwa';
import type {
  AiConnectionFailureReason,
  AiModel,
  AiProvider,
  UpdateSettingsPayload,
} from '../../types';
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
  const [testAiKey, { isLoading: isTestingAiKey }] = useTestAiKeyMutation();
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

  // Local BYOK Multi-Provider AI Key & Model state (stored strictly in browser localStorage)
  const [aiProvider, setAiProvider] = useState<AiProvider>(() => getStoredAiProvider());
  const [savedAiKey, setSavedAiKey] = useState<string>(() =>
    getStoredAiApiKey(getStoredAiProvider()),
  );
  const [aiKeyDraft, setAiKeyDraft] = useState<string>(() =>
    getStoredAiApiKey(getStoredAiProvider()),
  );
  const [aiModel, setAiModel] = useState<AiModel>(() =>
    getStoredAiModel(getStoredAiProvider()),
  );
  const [showAiKey, setShowAiKey] = useState(false);
  const [hasAiKeyError, setHasAiKeyError] = useState(false);
  const [aiKeyFeedback, setAiKeyFeedback] = useState<
    { type: 'saved'; masked: string } | { type: 'cleared' } | null
  >(null);
  const [aiTestResult, setAiTestResult] = useState<
    | { ok: true; latencyMs: number; model: string }
    | { ok: false; reason: AiConnectionFailureReason | 'network_error' }
    | null
  >(null);
  const [isExtensionGuideOpen, setIsExtensionGuideOpen] = useState(false);
  const installedExtensionVersion = getInstalledExtensionVersion();
  const isExtensionOutdated = isExtensionUpdateAvailable(installedExtensionVersion);
  const [pwaInstallPrompt, setPwaInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isPwaInstalled, setIsPwaInstalled] = useState<boolean>(() => isStandalonePwa());
  const [isPwaGuideOpen, setIsPwaGuideOpen] = useState(false);
  const isIos = isIosDevice();

  useEffect(() => {
    const unsubscribe = subscribePwaInstallPrompt((event) => {
      setPwaInstallPrompt(event);
      if (isStandalonePwa()) setIsPwaInstalled(true);
    });
    return unsubscribe;
  }, []);

  const handleInstallPwa = async () => {
    const outcome = await triggerPwaInstall();
    if (outcome === 'accepted') {
      setIsPwaInstalled(true);
    }
  };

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

  const activeProviderConfig = getAiProviderConfig(aiProvider);

  const handleAiProviderChange = (value: string) => {
    if (!isAiProvider(value)) return;
    setStoredAiProvider(value);
    setAiProvider(value);
    const nextSavedKey = getStoredAiApiKey(value);
    setSavedAiKey(nextSavedKey);
    setAiKeyDraft(nextSavedKey);
    setAiModel(getStoredAiModel(value));
    setShowAiKey(false);
    setHasAiKeyError(false);
    setAiKeyFeedback(null);
    setAiTestResult(null);
  };

  const handleSaveAiKey = () => {
    const trimmed = aiKeyDraft.trim();
    if (!isLikelyValidAiApiKey(trimmed)) {
      setAiKeyFeedback(null);
      setAiTestResult(null);
      setHasAiKeyError(true);
      return;
    }

    setStoredAiApiKey(trimmed, aiProvider);
    setSavedAiKey(trimmed);
    setAiKeyDraft(trimmed);
    setHasAiKeyError(false);
    setAiKeyFeedback({ type: 'saved', masked: maskAiApiKey(trimmed) });
  };

  const handleClearAiKey = () => {
    clearStoredAiApiKey(aiProvider);
    setSavedAiKey('');
    setAiKeyDraft('');
    setShowAiKey(false);
    setHasAiKeyError(false);
    setAiKeyFeedback({ type: 'cleared' });
    setAiTestResult(null);
  };

  const handleTestAiKey = async () => {
    const trimmed = aiKeyDraft.trim();
    if (!isLikelyValidAiApiKey(trimmed)) {
      setAiKeyFeedback(null);
      setAiTestResult(null);
      setHasAiKeyError(true);
      return;
    }
    setHasAiKeyError(false);
    setAiTestResult(null);
    try {
      const res = await testAiKey({
        provider: aiProvider,
        model: aiModel,
        apiKey: trimmed,
      }).unwrap();
      if (res.ok) {
        setAiTestResult({ ok: true, latencyMs: res.latencyMs, model: res.model });
      } else {
        setAiTestResult({ ok: false, reason: res.reason || 'provider_error' });
      }
    } catch {
      setAiTestResult({ ok: false, reason: 'network_error' });
    }
  };

  const handleAiModelChange = (value: string) => {
    if (!isModelValidForProvider(aiProvider, value)) return;
    setAiModel(value);
    setStoredAiModel(value, aiProvider);
    setAiTestResult(null);
  };

  const langOptions = [
    { value: 'en', label: t('profile.lang_en') },
    { value: 'vi', label: t('profile.lang_vi') },
  ];

  const aiProviderOptions = AI_PROVIDERS.map((provider) => ({
    value: provider.id,
    label: t(provider.labelKey, provider.defaultLabel),
  }));

  const aiModelOptions = activeProviderConfig.models.map((option) => ({
    value: option.value,
    label: t(option.labelKey, option.defaultLabel),
  }));

  const isAiKeyConfigured = savedAiKey.length > 0;
  const isAiKeyUnchanged = aiKeyDraft.trim() === savedAiKey;
  const aiKeyErrorMessage = hasAiKeyError
    ? t('settings.ai_key_invalid_error', {
        provider: activeProviderConfig.badgeLabel,
        defaultValue: `Please enter a valid ${activeProviderConfig.badgeLabel} API key (at least 20 characters, no spaces).`,
      })
    : '';
  const aiKeyFeedbackMessage =
    aiKeyFeedback?.type === 'saved'
      ? t('settings.ai_key_saved_msg', {
          provider: activeProviderConfig.badgeLabel,
          masked: aiKeyFeedback.masked,
          defaultValue: `${activeProviderConfig.badgeLabel} API key saved locally in your browser (${aiKeyFeedback.masked}).`,
        })
      : aiKeyFeedback?.type === 'cleared'
        ? t('settings.ai_key_cleared_msg', {
            provider: activeProviderConfig.badgeLabel,
            defaultValue: `Personal ${activeProviderConfig.badgeLabel} API key removed from this browser.`,
          })
        : '';

  const aiTestStatusMessage = aiTestResult
    ? aiTestResult.ok
      ? t('settings.ai_test_success', {
          provider: activeProviderConfig.badgeLabel,
          model: aiTestResult.model,
          ms: aiTestResult.latencyMs,
          defaultValue: `Connected to ${activeProviderConfig.badgeLabel} (${aiTestResult.model}) in ${aiTestResult.latencyMs}ms.`,
        })
      : aiTestResult.reason === 'invalid_key'
        ? t('settings.ai_test_invalid_key', {
            provider: activeProviderConfig.badgeLabel,
            defaultValue: `${activeProviderConfig.badgeLabel} rejected this API key. Check your key or permissions.`,
          })
        : aiTestResult.reason === 'rate_limited'
          ? t('settings.ai_test_rate_limited', {
              provider: activeProviderConfig.badgeLabel,
              defaultValue: `${activeProviderConfig.badgeLabel} reported a rate limit or quota exceeded on this key.`,
            })
          : t('settings.ai_test_provider_error', {
              provider: activeProviderConfig.badgeLabel,
              defaultValue: `Could not reach ${activeProviderConfig.badgeLabel} right now. Please try again shortly.`,
            })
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

            {/* BYOK Multi-Provider AI Configuration */}
            <div
              ref={aiSectionRef}
              id="settings-ai-byok"
              className={`settings-group ${highlightAiSection ? 'settings-group-highlighted' : ''}`}
              data-testid="settings-ai-byok-section"
            >
              <div className="settings-header">
                <KeyRound className="settings-icon" size={20} />
                <h4>{t('settings.ai_settings_title', 'AI & Personal API Key (BYOK)')}</h4>
                <span
                  className={`ai-status-pill ${isAiKeyConfigured ? 'configured' : 'unconfigured'}`}
                >
                  {isAiKeyConfigured
                    ? t('settings.ai_status_configured', 'Key saved')
                    : t('settings.ai_status_not_configured', 'Not configured')}
                </span>
              </div>

              <div className="settings-content">
                <p className="ai-settings-intro">
                  {t(
                    'settings.ai_settings_desc',
                    'Bring your own API key (Gemini, OpenAI, Groq, or OpenRouter) for smarter contextual vocabulary extraction.',
                  )}
                </p>

                <div className="setting-item ai-model-setting-item">
                  <div className="setting-label">
                    <span>{t('settings.ai_provider_label', 'AI Provider')}</span>
                    <p>
                      {t(
                        'settings.ai_provider_desc',
                        'Choose your preferred AI provider. Gemini and Groq offer generous free tiers.',
                      )}
                    </p>
                  </div>
                  <CuteSelect
                    options={aiProviderOptions}
                    value={aiProvider}
                    onChange={handleAiProviderChange}
                    className="settings-cute-select ai-model-select"
                    align="right"
                  />
                </div>

                <div className="ai-key-box">
                  <div className="ai-key-field">
                    <label htmlFor="settings-ai-api-key" className="ai-key-label">
                      {t('settings.ai_api_key_label', {
                        provider: activeProviderConfig.badgeLabel,
                        defaultValue: `Personal ${activeProviderConfig.badgeLabel} API Key`,
                      })}
                    </label>
                    <div className="ai-key-input-row">
                      <input
                        id="settings-ai-api-key"
                        type={showAiKey ? 'text' : 'password'}
                        className="ai-key-input"
                        value={aiKeyDraft}
                        onChange={(event) => {
                          setAiKeyDraft(event.target.value);
                          if (hasAiKeyError) setHasAiKeyError(false);
                          if (aiKeyFeedback) setAiKeyFeedback(null);
                          if (aiTestResult) setAiTestResult(null);
                        }}
                        placeholder={t('settings.ai_api_key_placeholder', {
                          provider: activeProviderConfig.badgeLabel,
                          prefix: activeProviderConfig.keyPlaceholder,
                          defaultValue: `Paste your ${activeProviderConfig.badgeLabel} API key (${activeProviderConfig.keyPlaceholder})`,
                        })}
                        autoComplete="off"
                        spellCheck={false}
                        aria-invalid={hasAiKeyError}
                      />
                      <button
                        type="button"
                        className="ai-key-visibility-btn"
                        onClick={() => setShowAiKey((prev) => !prev)}
                        aria-label={
                          showAiKey
                            ? t('settings.ai_hide_key', 'Hide API key')
                            : t('settings.ai_show_key', 'Show API key')
                        }
                      >
                        {showAiKey ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  {aiKeyErrorMessage && (
                    <p role="alert" className="ai-key-message error">
                      {aiKeyErrorMessage}
                    </p>
                  )}

                  {aiKeyFeedbackMessage && (
                    <p role="status" className="ai-key-message success">
                      {aiKeyFeedbackMessage}
                    </p>
                  )}

                  {aiTestResult && aiTestStatusMessage && (
                    <p
                      role={aiTestResult.ok ? 'status' : 'alert'}
                      className={`ai-key-message ${aiTestResult.ok ? 'success' : 'error'}`}
                      data-testid="ai-key-test-result"
                    >
                      {aiTestStatusMessage}
                    </p>
                  )}

                  <div className="ai-key-actions">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={handleSaveAiKey}
                      disabled={!aiKeyDraft.trim() || isAiKeyUnchanged}
                    >
                      <Check size={15} />
                      {t('settings.ai_save_key', 'Save Key')}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleTestAiKey}
                      isLoading={isTestingAiKey}
                      disabled={!aiKeyDraft.trim() || isTestingAiKey}
                    >
                      <Zap size={15} />
                      {t('settings.ai_test_key', 'Test Connection')}
                    </Button>
                    {isAiKeyConfigured && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleClearAiKey}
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
                      href={activeProviderConfig.keyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ai-studio-link"
                    >
                      {t(
                        activeProviderConfig.keyLinkLabelKey,
                        activeProviderConfig.defaultKeyLinkLabel,
                      )}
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
                    <span>{t('settings.ai_model_label', 'AI Model')}</span>
                    <p>
                      {t('settings.ai_model_desc', {
                        provider: activeProviderConfig.badgeLabel,
                        defaultValue: `Choose which ${activeProviderConfig.badgeLabel} model to use when extracting vocabulary with your key.`,
                      })}
                    </p>
                  </div>
                  <CuteSelect
                    options={aiModelOptions}
                    value={aiModel}
                    onChange={handleAiModelChange}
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
                  className={`ai-status-pill ${installedExtensionVersion && !isExtensionOutdated ? 'configured' : 'unconfigured'}`}
                >
                  {isExtensionOutdated
                    ? t('settings.ext_update_badge', {
                        version: LATEST_EXTENSION_VERSION,
                        defaultValue: `Update v${LATEST_EXTENSION_VERSION}`,
                      })
                    : installedExtensionVersion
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
                      {isExtensionOutdated && installedExtensionVersion
                        ? t('settings.ext_update_title', {
                            current: installedExtensionVersion,
                            latest: LATEST_EXTENSION_VERSION,
                            defaultValue: `New Extension update available (v${installedExtensionVersion} → v${LATEST_EXTENSION_VERSION})`,
                          })
                        : t(
                            'settings.ext_section_desc',
                            'Highlight English words or passages anywhere to save with context, run BYOK AI extraction (Gemini, OpenAI, Groq, OpenRouter), and review due flashcards from your Chrome toolbar.',
                          )}
                    </p>
                  </div>
                  <Button
                    variant={isExtensionOutdated ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setIsExtensionGuideOpen(true)}
                  >
                    <Download size={15} />
                    {isExtensionOutdated
                      ? t('settings.ext_update_btn', 'Update (.zip)')
                      : installedExtensionVersion
                        ? t('settings.ext_manage_btn', 'Guide & Sync')
                        : t('settings.ext_install_btn', 'Install Guide')}
                  </Button>
                </div>
              </div>
            </div>

            <div className="settings-divider"></div>

            {/* Installable App (PWA) */}
            <div className="settings-group" data-testid="settings-pwa-section">
              <div className="settings-header">
                <Smartphone className="settings-icon" size={20} />
                <h4>{t('settings.pwa_section_title', 'Install App (Mobile & Desktop)')}</h4>
                <span className={`ai-status-pill ${isPwaInstalled ? 'configured' : 'unconfigured'}`}>
                  {isPwaInstalled
                    ? t('settings.pwa_installed_badge', 'Installed')
                    : t('settings.pwa_ready_badge', 'PWA Ready')}
                </span>
              </div>
              <div className="settings-content">
                <div className="setting-item ext-settings-item">
                  <div className="setting-label">
                    <span>
                      {t('settings.pwa_section_subtitle', 'Study flashcards full-screen like a native app')}
                    </span>
                    <p>
                      {isPwaInstalled
                        ? t(
                            'settings.pwa_installed_desc',
                            'You are using LexiNote as an installed app.',
                          )
                        : isIos
                          ? t(
                              'settings.pwa_ios_hint',
                              'On iPhone/iPad Safari, tap Share → Add to Home Screen to install LexiNote.',
                            )
                          : pwaInstallPrompt
                            ? t(
                                'settings.pwa_install_desc',
                                'Install LexiNote to your home screen or desktop for faster launch and full-screen study mode.',
                              )
                            : t(
                                'settings.pwa_browser_hint',
                                'Use your browser menu (Install app / Add to Home Screen) to pin LexiNote for full-screen study.',
                              )}
                    </p>
                  </div>
                  {!isPwaInstalled && (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {pwaInstallPrompt && (
                        <Button variant="primary" size="sm" onClick={handleInstallPwa}>
                          <Download size={15} />
                          {t('settings.pwa_install_btn', 'Install App')}
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setIsPwaGuideOpen(true)}
                      >
                        <Smartphone size={15} />
                        {t('settings.pwa_guide_btn', 'How to Install')}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="settings-divider"></div>

            {/* Language & Study Link */}
            <div
              className="settings-group clickable-group"
              onClick={() => navigate('/notifications?tab=settings')}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  navigate('/notifications?tab=settings');
                }
              }}
              role="button"
              tabIndex={0}
            >
              <div className="settings-header">
                <Bell className="settings-icon" size={20} />
                <h4>{t('notifications.settings_link_title', 'Notifications & Study Reminders')}</h4>
                <ChevronRight className="group-arrow" size={20} />
              </div>
              <div className="settings-content">
                <p className="group-desc">
                  {t(
                    'notifications.settings_link_desc',
                    'Manage daily SRS push reminders, timezone, and registered devices',
                  )}
                </p>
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

      {isPwaGuideOpen && (
        <PwaInstallGuideModal
          isOpen={isPwaGuideOpen}
          onClose={() => setIsPwaGuideOpen(false)}
          context="install"
          canDirectInstall={Boolean(pwaInstallPrompt)}
          onDirectInstall={async () => {
            await handleInstallPwa();
            setIsPwaGuideOpen(false);
          }}
        />
      )}
    </div>
  );
};

export default SettingsPage;
