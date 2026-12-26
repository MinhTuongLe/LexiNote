import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  Check,
  Copy,
  Download,
  Puzzle,
  RefreshCw,
  Sparkles,
  BookOpen,
  MousePointerClick,
} from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import {
  CHROME_EXTENSIONS_URL,
  EXTENSION_DOWNLOAD_URL,
  LATEST_EXTENSION_VERSION,
  getInstalledExtensionVersion,
  isExtensionUpdateAvailable,
  syncSessionToExtension,
} from '../utils/extensionUtils';
import {
  getStoredAiApiKey,
  getStoredAiModel,
  getStoredAiProvider,
  getStoredGeminiApiKey,
  getStoredGeminiModel,
} from '../utils/aiSettings';
import type { RootState } from '../store';
import './ExtensionGuideModal.css';

interface ExtensionGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ExtensionGuideModal: React.FC<ExtensionGuideModalProps> = ({ isOpen, onClose }) => {
  const { t, i18n } = useTranslation();
  const { user, token, refreshToken } = useSelector((state: RootState) => state.auth);

  const [copiedUrl, setCopiedUrl] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncState, setSyncState] = useState<'idle' | 'ok' | 'err'>('idle');
  const [syncError, setSyncError] = useState('');

  const installedVersion = isOpen ? getInstalledExtensionVersion() : null;
  const updateAvailable = isOpen && isExtensionUpdateAvailable(installedVersion);
  const currentLang: 'en' | 'vi' = i18n?.language?.startsWith('vi') ? 'vi' : 'en';

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(CHROME_EXTENSIONS_URL);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  const handleSyncToExtension = async () => {
    if (!token || !user) return;
    setSyncBusy(true);
    setSyncState('idle');
    setSyncError('');

    const activeProvider = getStoredAiProvider();
    const activeApiKey = getStoredAiApiKey(activeProvider);
    const activeModel = getStoredAiModel(activeProvider);

    const result = await syncSessionToExtension({
      token,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        avatar: user.avatar,
      },
      aiProvider: activeProvider,
      aiApiKey: activeApiKey,
      aiModel: activeModel,
      geminiApiKey: getStoredGeminiApiKey(),
      geminiModel: getStoredGeminiModel(),
      apiBaseUrl: import.meta.env.VITE_API_URL || 'http://localhost:1337/api/v1/client',
      webAppUrl: window.location.origin,
      locale: currentLang,
      darkTheme: Boolean(user.settings?.preferences?.darkTheme),
    });

    setSyncBusy(false);
    if (result.ok) {
      setSyncState('ok');
    } else {
      setSyncState('err');
      setSyncError(
        result.error ||
          t(
            'settings.ext_sync_error',
            'Could not reach the extension. Reload this page after installing it.',
          ),
      );
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('settings.ext_modal_title', '🧩 LexiNote Chrome Extension (Free)')}
    >
      <div className="ext-guide-content">
        <div className="ext-guide-hero">
          <div className="ext-guide-hero-icon">
            <Puzzle size={22} />
          </div>
          <div className="ext-guide-hero-text">
            <div className="ext-guide-badge-row">
              <h4>{t('settings.ext_hero_heading', 'Learn Vocabulary Anywhere on the Web')}</h4>
              <span
                className={`ext-guide-pill ${updateAvailable ? 'update' : installedVersion ? 'connected' : 'free'}`}
              >
                {updateAvailable
                  ? t('settings.ext_update_badge', {
                      version: LATEST_EXTENSION_VERSION,
                      defaultValue: `Update v${LATEST_EXTENSION_VERSION}`,
                    })
                  : installedVersion
                    ? t('settings.ext_connected_badge', {
                        version: installedVersion,
                        defaultValue: `Connected (v${installedVersion})`,
                      })
                    : t('settings.ext_free_badge', '100% Free')}
              </span>
            </div>
            <p>
              {t(
                'settings.ext_hero_desc',
                'Highlight any English word or passage on news sites, blogs, or docs to save with context, run BYOK AI extraction (Gemini, OpenAI, Groq, OpenRouter), and review flashcards without switching tabs.',
              )}
            </p>
          </div>
        </div>

        {updateAvailable && installedVersion && (
          <div className="ext-guide-update-box" data-testid="ext-update-notice" role="status">
            <strong>
              {t('settings.ext_update_title', {
                current: installedVersion,
                latest: LATEST_EXTENSION_VERSION,
                defaultValue: `New Extension update available (v${installedVersion} → v${LATEST_EXTENSION_VERSION})`,
              })}
            </strong>
            <p>
              {t(
                'settings.ext_update_desc',
                'Download the latest .zip below, extract it over your existing extension folder, then click Reload on chrome://extensions.',
              )}
            </p>
          </div>
        )}

        <div className="ext-guide-actions-card">
          <a
            href={EXTENSION_DOWNLOAD_URL}
            download="lexinote-extension.zip"
            className="ext-download-btn"
          >
            <Download size={16} />
            {t('settings.ext_download_btn', 'Download Extension (.zip)')}
          </a>

          {installedVersion && token && user && (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleSyncToExtension}
              isLoading={syncBusy}
            >
              <RefreshCw size={15} />
              {t('settings.ext_sync_btn', 'Sync Account & AI Key')}
            </Button>
          )}
        </div>

        {syncState === 'ok' && (
          <p role="status" className="ext-guide-status ok">
            {t(
              'settings.ext_sync_success',
              'Synced successfully! Your LexiNote account and personal AI API key are ready in the extension.',
            )}
          </p>
        )}

        {syncState === 'err' && (
          <p role="alert" className="ext-guide-status err">
            {syncError}
          </p>
        )}

        <div className="ext-guide-section">
          <h5>{t('settings.ext_steps_heading', '4-Step Quick Install (Chrome / Edge / Brave)')}</h5>
          <ol className="ext-steps-list">
            <li>
              <strong>{t('settings.ext_step1_title', 'Download & unzip:')}</strong>{' '}
              {t(
                'settings.ext_step1_desc',
                'Download lexinote-extension.zip above and extract it into a permanent folder on your computer.',
              )}
            </li>
            <li>
              <strong>{t('settings.ext_step2_title', 'Open Extensions page:')}</strong>{' '}
              {t('settings.ext_step2_desc', 'Open a new browser tab and go to')}{' '}
              <span className="ext-code-copy">
                <code>{CHROME_EXTENSIONS_URL}</code>
                <button
                  type="button"
                  className="ext-copy-btn"
                  onClick={handleCopyUrl}
                  aria-label={t('settings.ext_copy_url', 'Copy chrome://extensions')}
                >
                  {copiedUrl ? <Check size={13} /> : <Copy size={13} />}
                  {copiedUrl
                    ? t('settings.ext_copied', 'Copied')
                    : t('settings.ext_copy', 'Copy')}
                </button>
              </span>
            </li>
            <li>
              <strong>{t('settings.ext_step3_title', 'Enable Developer mode:')}</strong>{' '}
              {t(
                'settings.ext_step3_desc',
                'Toggle Developer mode ON in the top-right corner of the Extensions page.',
              )}
            </li>
            <li>
              <strong>{t('settings.ext_step4_title', 'Load unpacked & sync:')}</strong>{' '}
              {t(
                'settings.ext_step4_desc',
                'Click Load unpacked, select the unzipped folder, pin LexiNote to your toolbar, then reload this page to sync your account in 1 click.',
              )}
            </li>
          </ol>
        </div>

        <div className="ext-guide-section">
          <h5>{t('settings.ext_usage_heading', 'How to Use')}</h5>
          <div className="ext-usage-grid">
            <div className="ext-usage-item">
              <MousePointerClick size={16} className="ext-usage-icon" />
              <div>
                <strong>{t('settings.ext_use1_title', 'Highlight & Quick Save')}</strong>
                <p>
                  {t(
                    'settings.ext_use1_desc',
                    'Select any English word (or press Alt+L) to auto-capture its sentence and phonetic.',
                  )}
                </p>
              </div>
            </div>
            <div className="ext-usage-item">
              <Sparkles size={16} className="ext-usage-icon" />
              <div>
                <strong>{t('settings.ext_use2_title', 'Passage AI Extract')}</strong>
                <p>
                  {t(
                    'settings.ext_use2_desc',
                    'Highlight a paragraph or right-click to extract key words using your BYOK AI key.',
                  )}
                </p>
              </div>
            </div>
            <div className="ext-usage-item">
              <BookOpen size={16} className="ext-usage-icon" />
              <div>
                <strong>{t('settings.ext_use3_title', 'Mini Flashcard Popup')}</strong>
                <p>
                  {t(
                    'settings.ext_use3_desc',
                    'See due review count on the toolbar icon and flip flashcards right from the popup.',
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default ExtensionGuideModal;
