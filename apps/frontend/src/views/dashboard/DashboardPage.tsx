import React, { useEffect, useMemo, useState, lazy, Suspense } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Plus, Play, Book, TrendingUp, Upload, Gamepad2, Sparkles, Layers, Puzzle, X } from 'lucide-react';
import Button from '../../components/Button';
import Card from '../../components/Card';
import Modal from '../../components/Modal';
import WordForm from '../../components/WordForm';
import SkeletonWordCard from '../../components/SkeletonWordCard';
import CountUp from '../../components/CountUp';
import {
  useGetDashboardStatsQuery,
  useCreateWordMutation,
  useImportWordsMutation,
} from '../../store/apiSlice';
import { useCuteDialog } from '../../context/useCuteDialog';
import { getTypeLabel } from '../../utils/wordUtils';
import { getApiErrorMessage } from '../../utils/errorUtils';
import {
  LATEST_EXTENSION_VERSION,
  dismissExtensionBanner,
  dismissExtensionUpdateBanner,
  getInstalledExtensionVersion,
  shouldShowExtensionNudge,
  shouldShowExtensionUpdateNotice,
} from '../../utils/extensionUtils';
import type { CreateWordDTO, ImportedWord } from '../../types';
import type { RootState } from '../../store';

const WordImport = lazy(() => import('../../components/WordImport'));
const AiExtractModal = lazy(() => import('../../components/AiExtractModal'));
const ExtensionGuideModal = lazy(() => import('../../components/ExtensionGuideModal'));

const BULK_CHUNK_SIZE = 100;

const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t, i18n } = useTranslation();
  const { user } = useSelector((state: RootState) => state.auth);
  const { showAlert } = useCuteDialog();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isAiExtractModalOpen, setIsAiExtractModalOpen] = useState(
    () => searchParams.get('open') === 'ai-extract',
  );
  const [isExtensionGuideOpen, setIsExtensionGuideOpen] = useState(false);
  const installedExtensionVersion = getInstalledExtensionVersion();
  const [extensionBannerDismissed, setExtensionBannerDismissed] = useState<boolean>(
    () => !shouldShowExtensionNudge(),
  );
  const [extensionUpdateDismissed, setExtensionUpdateDismissed] = useState<boolean>(
    () => !shouldShowExtensionUpdateNotice(installedExtensionVersion),
  );

  useEffect(() => {
    if (searchParams.get('open') === 'ai-extract') {
      const next = new URLSearchParams(searchParams);
      next.delete('open');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleDismissExtensionBanner = () => {
    dismissExtensionBanner();
    setExtensionBannerDismissed(true);
  };

  const handleDismissExtensionUpdate = () => {
    dismissExtensionUpdateBanner();
    setExtensionUpdateDismissed(true);
  };

  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchStats,
  } = useGetDashboardStatsQuery();
  const [createWord, { isLoading: isCreating }] = useCreateWordMutation();
  const [importWords, { isLoading: isImporting }] = useImportWordsMutation();

  const weekTrackerDays = useMemo(() => {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const diffToMon = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const monday = new Date(now);
    monday.setDate(now.getDate() - diffToMon);

    return Array.from({ length: 7 }, (_, i) => {
      const currentDay = new Date(monday);
      currentDay.setDate(monday.getDate() + i);
      const yyyy = currentDay.getFullYear();
      const mm = String(currentDay.getMonth() + 1).padStart(2, '0');
      const dd = String(currentDay.getDate()).padStart(2, '0');
      return {
        index: i,
        dateKey: `${yyyy}-${mm}-${dd}`,
        dayLabel: currentDay.toLocaleDateString(i18n.language, { weekday: 'narrow' }),
        isToday: i === diffToMon,
        isPast: i <= diffToMon,
      };
    });
  }, [i18n.language]);

  const handleAddWord = async (data: CreateWordDTO) => {
    try {
      await createWord(data).unwrap();
      showAlert(t('common.success'), t('dashboard.add_success'), 'success');
      setIsModalOpen(false);
    } catch (error: unknown) {
      showAlert(t('common.error'), getApiErrorMessage(error, t('dashboard.add_error')), 'error');
    }
  };

  const handleImport = async (words: ImportedWord[]) => {
    try {
      let totalImported = 0;
      for (let i = 0; i < words.length; i += BULK_CHUNK_SIZE) {
        const chunk = words.slice(i, i + BULK_CHUNK_SIZE);
        const res = await importWords(chunk).unwrap();
        totalImported += res.imported ?? chunk.length;
      }
      showAlert(t('common.success'), t('dashboard.import_success', { count: totalImported }), 'success');
      setIsImportModalOpen(false);
    } catch (error: unknown) {
      showAlert(t('common.error'), getApiErrorMessage(error, t('dashboard.import_error')), 'error');
    }
  };

  return (
    <div className="hero-section">
      <header className="section-header animate-pop">
        <div className="hero-text">
          <h1>{t('dashboard.welcome')}</h1>
          <p>{t('dashboard.ready_to_learn')}</p>
        </div>
        <div className="hero-actions">
          <Button variant="primary" onClick={() => setIsModalOpen(true)}>
            <Plus size={20} /> {t('dashboard.add_word')}
          </Button>
          <Button variant="outline" onClick={() => setIsImportModalOpen(true)}>
            <Upload size={20} /> {t('dashboard.import')}
          </Button>
        </div>
      </header>

      {statsError && (
        <Card className="empty-card" role="alert">
          <p>{t('dashboard.stats_load_error', 'Could not load dashboard statistics.')}</p>
          <Button variant="outline" onClick={() => refetchStats()}>{t('common.retry', 'Retry')}</Button>
        </Card>
      )}

      <Card className="streak-hero-card clickable" onClick={() => navigate('/stats')}>
        <div className="streak-main">
          <div className="stat-icon">🔥</div>
          <div className="streak-info">
            <div className="streak-count">
              <span className="number">
                {statsLoading ? 0 : <CountUp end={stats?.streak || 0} />}
              </span>
              <span className="label">{t('dashboard.day_streak')}</span>
            </div>
            <p>{t('dashboard.keep_going')}</p>
          </div>
        </div>

        <div className="streak-tracker">
          {weekTrackerDays.map(({ index, dateKey, dayLabel, isToday, isPast }) => {
            const activityByDate = stats?.weeklyActivity?.find((entry) => entry.date === dateKey);
            const activity = activityByDate ?? (stats?.weeklyActivity ? stats.weeklyActivity[index] : null);
            const isStudied = Boolean(activity && activity.count > 0);
            return (
              <div
                key={dateKey}
                className={`tracker-day ${isStudied ? 'active' : ''} ${isToday ? 'today' : ''} ${!isPast ? 'future' : ''}`}
              >
                <span className="day-name">{dayLabel}</span>
                {isStudied && <div className="check-mark">✓</div>}
              </div>
            );
          })}
        </div>
      </Card>

      <div className="stats-grid main-actions">
        <Card className="stat-card pink clickable" onClick={() => navigate('/study')}>
          <div className="stat-icon"><Play size={32} /></div>
          <div className="stat-info">
            <h3>{t('dashboard.start_study')}</h3>
            <p>
              {statsLoading
                ? '...'
                : stats?.dueReviewsCount
                  ? t('dashboard.words_due', { count: stats.dueReviewsCount })
                  : t('dashboard.words_due_zero')}
            </p>
          </div>
        </Card>

        <Card className="stat-card yellow clickable" onClick={() => navigate('/library')}>
          <div className="stat-icon"><Book size={32} /></div>
          <div className="stat-info">
            <h3>{t('dashboard.library')}</h3>
            <p>
              {statsLoading
                ? '...'
                : stats?.totalWords
                  ? t('dashboard.words_count', { count: stats.totalWords })
                  : t('dashboard.words_count_zero')}
            </p>
          </div>
        </Card>

        <Card className="stat-card purple clickable" onClick={() => setIsAiExtractModalOpen(true)}>
          <div className="stat-icon"><Sparkles size={32} /></div>
          <div className="stat-info">
            <h3>{t('dashboard.ai_extract_title', 'AI Extract')}</h3>
            <p>{t('dashboard.ai_extract_subtitle', 'Smart AI vocabulary extraction')}</p>
          </div>
        </Card>

        <Card className="stat-card blue clickable" onClick={() => navigate('/decks')}>
          <div className="stat-icon"><Layers size={32} /></div>
          <div className="stat-info">
            <h3>{t('dashboard.decks_title', 'Curated Decks')}</h3>
            <p>{t('dashboard.decks_subtitle', 'IELTS, TOEIC, IT Tech')}</p>
          </div>
        </Card>

        <Card className="stat-card green clickable" onClick={() => navigate('/match-game')}>
          <div className="stat-icon"><Gamepad2 size={32} /></div>
          <div className="stat-info">
            <h3>{t('dashboard.minigame')}</h3>
            <p>{t('dashboard.word_match')}</p>
          </div>
        </Card>
      </div>

      <div className="stats-grid secondary-metrics">
        <Card className="stat-card purple clickable" onClick={() => navigate('/stats')}>
          <div className="stat-icon"><TrendingUp size={28} /></div>
          <div className="stat-info">
            <h3>{t('stats.accuracy')}</h3>
            <p className="metric-value">
              {statsLoading ? '0%' : <><CountUp end={stats?.accuracy || 0} />%</>}
            </p>
          </div>
        </Card>

        <Card className="stat-card blue clickable" onClick={() => navigate('/stats')}>
          <div className="stat-icon">⏰</div>
          <div className="stat-info">
            <h3>{t('stats.total_time')}</h3>
            <p className="metric-value">
              {statsLoading ? '0' : <><CountUp end={stats?.totalTimeSpentMinutes || 0} /> {t('stats.minutes')}</>}
            </p>
          </div>
        </Card>
      </div>

      {!extensionUpdateDismissed && installedExtensionVersion && (
        <div className="extension-nudge-banner" data-testid="dashboard-extension-update-banner">
          <div className="extension-nudge-left">
            <div className="extension-nudge-icon">
              <Puzzle size={20} />
            </div>
            <div className="extension-nudge-text">
              <strong>
                {t('dashboard.ext_update_banner_title', {
                  version: LATEST_EXTENSION_VERSION,
                  defaultValue: `Chrome Extension v${LATEST_EXTENSION_VERSION} is available`,
                })}
              </strong>
              <p>
                {t('dashboard.ext_update_banner_desc', {
                  current: installedExtensionVersion,
                  latest: LATEST_EXTENSION_VERSION,
                  defaultValue: `You are on v${installedExtensionVersion}. Download the latest .zip to get saved-word highlighting and the newest improvements.`,
                })}
              </p>
            </div>
          </div>
          <div className="extension-nudge-actions">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsExtensionGuideOpen(true)}
            >
              {t('dashboard.ext_update_banner_cta', 'Update Extension')}
            </Button>
            <button
              type="button"
              className="extension-nudge-dismiss"
              onClick={handleDismissExtensionUpdate}
              aria-label={t('dashboard.ext_banner_dismiss', "Don't show again")}
              title={t('dashboard.ext_banner_dismiss', "Don't show again")}
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {!extensionBannerDismissed && (stats?.totalWords ?? 0) >= 1 && (
        <div className="extension-nudge-banner" data-testid="dashboard-extension-banner">
          <div className="extension-nudge-left">
            <div className="extension-nudge-icon">
              <Puzzle size={20} />
            </div>
            <div className="extension-nudge-text">
              <strong>
                {t('dashboard.ext_banner_title', 'Save vocabulary from any webpage in 1 click')}
              </strong>
              <p>
                {t(
                  'dashboard.ext_banner_desc',
                  'Try the free LexiNote Chrome Extension — highlight words with context or run AI Extract without leaving your tab.',
                )}
              </p>
            </div>
          </div>
          <div className="extension-nudge-actions">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsExtensionGuideOpen(true)}
            >
              {t('dashboard.ext_banner_cta', 'Get Free Extension')}
            </Button>
            <button
              type="button"
              className="extension-nudge-dismiss"
              onClick={handleDismissExtensionBanner}
              aria-label={t('dashboard.ext_banner_dismiss', "Don't show again")}
              title={t('dashboard.ext_banner_dismiss', "Don't show again")}
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      <section className="recent-section">
        <div className="section-header">
          <h2>{t('dashboard.recently_added')}</h2>
          <Button variant="outline" onClick={() => navigate('/library')}>{t('dashboard.view_all')}</Button>
        </div>
        <div className="word-list">
          {statsLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <SkeletonWordCard key={i} hasFooter={true} />
            ))
          ) : !stats?.recentWords?.length ? (
            <Card className="empty-card">
              <p>{t('dashboard.empty_library')}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center', marginTop: '14px' }}>
                <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
                  <Plus size={15} /> {t('dashboard.add_word')}
                </Button>
                <Button variant="secondary" size="sm" onClick={() => navigate('/decks')}>
                  <Layers size={15} /> {t('dashboard.decks_title', 'Curated Decks')}
                </Button>
              </div>
            </Card>
          ) : (
            stats.recentWords.map((word) => (
              <Card key={word.id} className="word-item">
                <div className="word-header">
                  <h3>{word.word}</h3>
                  <span className="type-tag">{getTypeLabel(word.type, t, user?.settings)}</span>
                </div>
                <p className="meaning">{word.meaningVi}</p>
                <div className="card-footer">
                  <span className="level">{t('dashboard.progress', { percent: word.progress || 0 })}</span>
                  <div className="progress-bar-mini">
                    <div className="progress-fill-mini" style={{ width: `${word.progress || 0}%` }}></div>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      </section>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t('dashboard.add_word')}
      >
        <WordForm
          onSubmit={handleAddWord}
          onCancel={() => setIsModalOpen(false)}
          isLoading={isCreating}
        />
      </Modal>

      <Modal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        title={t('dashboard.import')}
      >
        <Suspense fallback={<p>{t('common.loading')}</p>}>
          <WordImport
            onImport={handleImport}
            onCancel={() => setIsImportModalOpen(false)}
            isLoading={isImporting}
          />
        </Suspense>
      </Modal>

      {isAiExtractModalOpen && (
        <Suspense fallback={null}>
          <AiExtractModal
            isOpen={isAiExtractModalOpen}
            onClose={() => setIsAiExtractModalOpen(false)}
          />
        </Suspense>
      )}

      {isExtensionGuideOpen && (
        <Suspense fallback={null}>
          <ExtensionGuideModal
            isOpen={isExtensionGuideOpen}
            onClose={() => setIsExtensionGuideOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
};

export default DashboardPage;
