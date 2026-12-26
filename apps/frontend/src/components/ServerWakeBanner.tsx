import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, X } from 'lucide-react';
import { SERVER_WAKING_EVENT } from '../utils/serverWake';
import './ServerWakeBanner.css';

const ServerWakeBanner: React.FC = () => {
  const { t } = useTranslation();
  const [isWaking, setIsWaking] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handleWakeEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ waking?: boolean }>).detail;
      const nextWaking = Boolean(detail?.waking);
      setIsWaking(nextWaking);
      if (!nextWaking) {
        setDismissed(false);
      }
    };

    window.addEventListener(SERVER_WAKING_EVENT, handleWakeEvent);
    return () => window.removeEventListener(SERVER_WAKING_EVENT, handleWakeEvent);
  }, []);

  if (!isWaking || dismissed) return null;

  return (
    <div
      className="server-wake-banner"
      role="status"
      aria-live="polite"
      data-testid="server-wake-banner"
    >
      <Loader2 size={16} className="server-wake-spinner" aria-hidden="true" />
      <span>
        {t(
          'common.server_waking_notice',
          'Waking up LexiNote server (free tier may take ~30s on first load)...',
        )}
      </span>
      <button
        type="button"
        className="server-wake-dismiss"
        onClick={() => setDismissed(true)}
        aria-label={t('common.close', 'Close')}
      >
        <X size={14} />
      </button>
    </div>
  );
};

export default ServerWakeBanner;
