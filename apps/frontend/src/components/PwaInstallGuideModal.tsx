import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BellRing,
  Check,
  Compass,
  Copy,
  Download,
  Monitor,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
} from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import {
  detectPwaPlatform,
  isIosOtherBrowser,
  type PwaPlatform,
} from '../utils/pwa';
import './PwaInstallGuideModal.css';

interface PwaInstallGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  context?: 'install' | 'push';
  initialPlatform?: PwaPlatform;
  canDirectInstall?: boolean;
  onDirectInstall?: () => void | Promise<void>;
}

const PwaInstallGuideModal: React.FC<PwaInstallGuideModalProps> = ({
  isOpen,
  onClose,
  context = 'install',
  initialPlatform,
  canDirectInstall = false,
  onDirectInstall,
}) => {
  const { t } = useTranslation();
  const detectedPlatform = initialPlatform ?? detectPwaPlatform();
  const [selectedPlatform, setSelectedPlatform] = useState<PwaPlatform>(detectedPlatform);
  const [copiedLink, setCopiedLink] = useState(false);

  const showSafariSwitchHint = selectedPlatform === 'ios' && isIosOtherBrowser();
  const isPushContext = context === 'push';

  const handleCopyAppUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isPushContext
          ? t('settings.pwa_guide_push_title', 'Enable Push on iPhone / iPad')
          : t('settings.pwa_guide_title', 'Install LexiNote App (Optional)')
      }
    >
      <div className="pwa-guide-content" data-testid="pwa-install-guide-modal">
        <div className="pwa-guide-hero">
          <div className="pwa-guide-hero-icon" aria-hidden="true">
            {isPushContext ? <BellRing size={22} /> : <Smartphone size={22} />}
          </div>
          <div className="pwa-guide-hero-text">
            <h4>
              {isPushContext
                ? t(
                    'settings.pwa_guide_push_heading',
                    'Add LexiNote to your Home Screen first',
                  )
                : t(
                    'settings.pwa_guide_install_heading',
                    'Study full-screen like a native app — 100% free',
                  )}
            </h4>
            <p>
              {isPushContext
                ? t(
                    'settings.pwa_guide_push_desc',
                    'Apple requires web apps to be added to the Home Screen before sending background push reminders. Takes about 15 seconds!',
                  )
                : t(
                    'settings.pwa_guide_install_desc',
                    'No App Store or Google Play needed. Pin LexiNote for 1-tap launch, full-screen flashcards, and mobile study reminders.',
                  )}
            </p>
          </div>
        </div>

        <div
          className="pwa-platform-tabs"
          role="tablist"
          aria-label={t('settings.pwa_guide_platform_label', 'Choose your device')}
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedPlatform === 'ios'}
            className={`pwa-platform-tab ${selectedPlatform === 'ios' ? 'active' : ''}`}
            onClick={() => setSelectedPlatform('ios')}
          >
            <Smartphone size={14} />
            {t('settings.pwa_platform_ios', 'iPhone / iPad')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={selectedPlatform === 'android'}
            className={`pwa-platform-tab ${selectedPlatform === 'android' ? 'active' : ''}`}
            onClick={() => setSelectedPlatform('android')}
          >
            <Smartphone size={14} />
            {t('settings.pwa_platform_android', 'Android')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={selectedPlatform === 'desktop'}
            className={`pwa-platform-tab ${selectedPlatform === 'desktop' ? 'active' : ''}`}
            onClick={() => setSelectedPlatform('desktop')}
          >
            <Monitor size={14} />
            {t('settings.pwa_platform_desktop', 'Desktop')}
          </button>
        </div>

        {selectedPlatform === 'ios' && (
          <div className="pwa-steps-container" data-testid="pwa-guide-steps-ios">
            {showSafariSwitchHint && (
              <div className="pwa-safari-callout" data-testid="pwa-ios-safari-callout">
                <div className="pwa-safari-callout-text">
                  <Compass size={16} aria-hidden="true" />
                  <span>
                    {t(
                      'settings.pwa_ios_open_safari_hint',
                      'You seem to be using an in-app browser or Chrome on iOS. For the smoothest setup, copy this link and open it in Safari first.',
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  className="pwa-copy-link-btn"
                  onClick={() => void handleCopyAppUrl()}
                >
                  {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                  {copiedLink
                    ? t('settings.ext_copied', 'Copied')
                    : t('settings.pwa_copy_link_btn', 'Copy Link')}
                </button>
              </div>
            )}

            <ol className="pwa-step-cards">
              <li className="pwa-step-card">
                <span className="pwa-step-badge">1</span>
                <span className="pwa-step-icon" aria-hidden="true">
                  <Share size={18} />
                </span>
                <div className="pwa-step-body">
                  <strong>{t('settings.pwa_ios_step1_title', 'Tap the Share icon in Safari')}</strong>
                  <p>
                    {t(
                      'settings.pwa_ios_step1_desc',
                      'Look for the square icon with an upward arrow at the bottom bar (iPhone) or top-right (iPad).',
                    )}
                  </p>
                </div>
              </li>

              <li className="pwa-step-card">
                <span className="pwa-step-badge">2</span>
                <span className="pwa-step-icon" aria-hidden="true">
                  <PlusSquare size={18} />
                </span>
                <div className="pwa-step-body">
                  <strong>
                    {t('settings.pwa_ios_step2_title', 'Select "Add to Home Screen"')}
                  </strong>
                  <p>
                    {t(
                      'settings.pwa_ios_step2_desc',
                      'Scroll down the Share sheet, tap "Add to Home Screen", then tap "Add" in the top-right corner.',
                    )}
                  </p>
                </div>
              </li>

              <li className="pwa-step-card">
                <span className="pwa-step-badge">3</span>
                <span className="pwa-step-icon" aria-hidden="true">
                  <Smartphone size={18} />
                </span>
                <div className="pwa-step-body">
                  <strong>
                    {t('settings.pwa_ios_step3_title', 'Open LexiNote from your Home Screen')}
                  </strong>
                  <p>
                    {t(
                      'settings.pwa_ios_step3_desc',
                      'Tap the new LexiNote icon on your Home Screen so it launches as a full-screen app.',
                    )}
                  </p>
                </div>
              </li>

              {isPushContext && (
                <li className="pwa-step-card highlight">
                  <span className="pwa-step-badge">4</span>
                  <span className="pwa-step-icon" aria-hidden="true">
                    <BellRing size={18} />
                  </span>
                  <div className="pwa-step-body">
                    <strong>
                      {t('settings.pwa_ios_step4_title', 'Turn on Push Reminders')}
                    </strong>
                    <p>
                      {t(
                        'settings.pwa_ios_step4_desc',
                        'Inside the Home Screen app, come back here and tap "Enable Push on This Device", then choose Allow.',
                      )}
                    </p>
                  </div>
                </li>
              )}
            </ol>
          </div>
        )}

        {selectedPlatform === 'android' && (
          <div className="pwa-steps-container" data-testid="pwa-guide-steps-android">
            {canDirectInstall && onDirectInstall && (
              <div className="pwa-direct-install-box">
                <Button variant="primary" size="sm" onClick={() => void onDirectInstall()}>
                  <Download size={15} />
                  {t('settings.pwa_install_btn', 'Install App')}
                </Button>
                <span>
                  {t(
                    'settings.pwa_direct_install_ready',
                    'Your browser supports 1-tap install right now.',
                  )}
                </span>
              </div>
            )}

            <ol className="pwa-step-cards">
              <li className="pwa-step-card">
                <span className="pwa-step-badge">1</span>
                <span className="pwa-step-icon" aria-hidden="true">
                  <MoreVertical size={18} />
                </span>
                <div className="pwa-step-body">
                  <strong>{t('settings.pwa_android_step1_title', 'Open browser menu (⋮)')}</strong>
                  <p>
                    {t(
                      'settings.pwa_android_step1_desc',
                      'Tap the three-dot menu icon in the top-right corner of Chrome or Edge.',
                    )}
                  </p>
                </div>
              </li>

              <li className="pwa-step-card">
                <span className="pwa-step-badge">2</span>
                <span className="pwa-step-icon" aria-hidden="true">
                  <Download size={18} />
                </span>
                <div className="pwa-step-body">
                  <strong>
                    {t('settings.pwa_android_step2_title', 'Tap "Install app" or "Add to Home screen"')}
                  </strong>
                  <p>
                    {t(
                      'settings.pwa_android_step2_desc',
                      'Confirm by tapping "Install". LexiNote will appear alongside your other apps.',
                    )}
                  </p>
                </div>
              </li>

              <li className="pwa-step-card">
                <span className="pwa-step-badge">3</span>
                <span className="pwa-step-icon" aria-hidden="true">
                  <Smartphone size={18} />
                </span>
                <div className="pwa-step-body">
                  <strong>{t('settings.pwa_android_step3_title', 'Launch from Home Screen')}</strong>
                  <p>
                    {t(
                      'settings.pwa_android_step3_desc',
                      'Open the LexiNote icon for full-screen flashcards and background study reminders.',
                    )}
                  </p>
                </div>
              </li>
            </ol>
          </div>
        )}

        {selectedPlatform === 'desktop' && (
          <div className="pwa-steps-container" data-testid="pwa-guide-steps-desktop">
            {canDirectInstall && onDirectInstall && (
              <div className="pwa-direct-install-box">
                <Button variant="primary" size="sm" onClick={() => void onDirectInstall()}>
                  <Download size={15} />
                  {t('settings.pwa_install_btn', 'Install App')}
                </Button>
                <span>
                  {t(
                    'settings.pwa_direct_install_ready',
                    'Your browser supports 1-tap install right now.',
                  )}
                </span>
              </div>
            )}

            <ol className="pwa-step-cards">
              <li className="pwa-step-card">
                <span className="pwa-step-badge">1</span>
                <span className="pwa-step-icon" aria-hidden="true">
                  <Download size={18} />
                </span>
                <div className="pwa-step-body">
                  <strong>
                    {t(
                      'settings.pwa_desktop_step1_title',
                      'Chrome / Edge: Click the Install icon in the address bar',
                    )}
                  </strong>
                  <p>
                    {t(
                      'settings.pwa_desktop_step1_desc',
                      'Look at the right edge of the URL bar (or menu ⋮ → Save and share → Install LexiNote).',
                    )}
                  </p>
                </div>
              </li>

              <li className="pwa-step-card">
                <span className="pwa-step-badge">2</span>
                <span className="pwa-step-icon" aria-hidden="true">
                  <Monitor size={18} />
                </span>
                <div className="pwa-step-body">
                  <strong>
                    {t('settings.pwa_desktop_step2_title', 'Safari on macOS: File → Add to Dock')}
                  </strong>
                  <p>
                    {t(
                      'settings.pwa_desktop_step2_desc',
                      'In macOS Sonoma or newer, open File → Add to Dock (or Share → Add to Dock).',
                    )}
                  </p>
                </div>
              </li>
            </ol>
          </div>
        )}

        <p className="pwa-optional-note">
          {t(
            'settings.pwa_optional_note',
            'Completely optional — you can keep using LexiNote directly in your browser anytime.',
          )}
        </p>

        <div className="pwa-guide-footer">
          <Button variant="outline" size="sm" onClick={onClose}>
            {t('common.close', 'Close')}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default PwaInstallGuideModal;
