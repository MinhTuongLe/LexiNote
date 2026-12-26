import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Card from '../components/Card';
import Button from '../components/Button';
import {
  RotateCw,
  Check,
  AlertTriangle,
  Zap,
  X,
  Volume2,
  VolumeX,
  Send,
} from 'lucide-react';
import { useUpdateSRSMutation, useGetDueReviewsQuery, useGetSettingsQuery } from '../store/apiSlice';
import { useCuteDialog } from '../context/useCuteDialog';
import { useTranslation } from 'react-i18next';
import { useSound } from '../hooks/useSound';
import { speakText } from '../utils/speech';
import { getTypeLabel } from '../utils/wordUtils';
import type { Review } from '../types';
import './StudyMode.css';
import { createQuizChoices } from './studyModeUtils';

interface StudyModeProps {
  onComplete: () => void;
}

type StudyModeType = 'flashcard' | 'quiz' | 'writing' | 'listening';

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

interface StudyModeSessionProps {
  onComplete: () => void;
  studyQueryMode?: 'weak';
  studyWordId?: number;
  sessionKey: string;
}

const StudyMode: React.FC<StudyModeProps> = ({ onComplete }) => {
  const [searchParams] = useSearchParams();
  const studyQueryMode = searchParams.get('mode') === 'weak' ? 'weak' : undefined;
  const wordIdParam = searchParams.get('wordId');
  const parsedWordId = wordIdParam ? Number(wordIdParam) : undefined;
  const studyWordId = Number.isFinite(parsedWordId) ? parsedWordId : undefined;
  const sessionKey = `${studyQueryMode ?? 'due'}:${studyWordId ?? ''}`;

  return (
    <StudyModeSession
      key={sessionKey}
      onComplete={onComplete}
      studyQueryMode={studyQueryMode}
      studyWordId={studyWordId}
      sessionKey={sessionKey}
    />
  );
};

const StudyModeSession: React.FC<StudyModeSessionProps> = ({
  onComplete,
  studyQueryMode,
  studyWordId,
  sessionKey,
}) => {

  const { data: dueReviews = [], isLoading, isError, refetch } = useGetDueReviewsQuery(
    studyQueryMode || studyWordId ? { mode: studyQueryMode, wordId: studyWordId } : undefined,
  );
  const { data: settingsData } = useGetSettingsQuery();
  const { playSound } = useSound();

  // Immutable session snapshot captured on first rating so RTK Query refetch after updateSRS
  // does not shrink the live queue and skip 50% of words or stick on Loading.
  const [snapshotQueue, setSnapshotQueue] = useState<{ key: string; items: Review[] } | null>(null);
  const activeQueue = snapshotQueue?.key === sessionKey ? snapshotQueue.items : dueReviews;

  const [studyMode, setStudyMode] = useState<StudyModeType>('flashcard');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [autoSpeakOverride, setAutoSpeakOverride] = useState<boolean | null>(null);
  const [results, setResults] = useState<{ word: string; rating: string; color: string }[]>([]);
  const [isFinished, setIsFinished] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isSubmittingRef = useRef(false);
  const pendingTimerRef = useRef<number | null>(null);
  const pendingAdvanceRef = useRef(false);

  const autoSpeak = autoSpeakOverride ?? settingsData?.audio?.autoSpeak ?? true;
  const flashcardFront = settingsData?.preferences?.flashcardFront ?? 'en';
  const audioSettings = settingsData?.audio;

  // Quiz Mode states
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isQuizAnswered, setIsQuizAnswered] = useState(false);

  // Writing Mode states
  const [writingInput, setWritingInput] = useState('');
  const [writingFeedback, setWritingFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');

  const [updateSRS] = useUpdateSRSMutation();
  const { showAlert } = useCuteDialog();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const clearPendingTimer = useCallback((options?: { flushAdvance?: boolean }) => {
    if (pendingTimerRef.current !== null) {
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    if (pendingAdvanceRef.current) {
      pendingAdvanceRef.current = false;
      if (options?.flushAdvance) {
        setCurrentIndex((prev) => prev + 1);
      }
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }, []);

  useEffect(() => () => clearPendingTimer(), [clearPendingTimer]);

  const currentReview = activeQueue[currentIndex];
  const word = currentReview && typeof currentReview.word === 'object' ? currentReview.word : null;
  const frontIsEnglish = flashcardFront === 'en';

  // Auto speak when a new card is shown (skip Writing mode and Vietnamese-front Flashcard so the answer isn't spoiled)
  useEffect(() => {
    if (!word || !autoSpeak || isFinished) return;
    if (studyMode === 'writing') return;
    if (studyMode === 'flashcard' && !frontIsEnglish) return;

    speakText(word.word, {
      voiceLang: audioSettings?.voiceLang,
      rate: audioSettings?.rate,
      pitch: audioSettings?.pitch,
      audioUrl: word.audioUrl,
    });
  }, [currentIndex, word, autoSpeak, isFinished, studyMode, frontIsEnglish, audioSettings]);

  const resetInteractiveState = useCallback((options?: { flushAdvance?: boolean }) => {
    clearPendingTimer(options);
    setSelectedOption(null);
    setIsQuizAnswered(false);
    setWritingInput('');
    setWritingFeedback('idle');
    setIsFlipped(false);
  }, [clearPendingTimer]);

  const handleModeChange = useCallback((mode: StudyModeType) => {
    resetInteractiveState({ flushAdvance: true });
    setStudyMode(mode);
  }, [resetInteractiveState]);

  // Generate 4 randomized choices for Quiz and Listening modes
  const quizChoices = useMemo(() => {
    if (!word) return [];
    const correct = word.meaningVi;

    const otherMeanings = activeQueue
      .map((r) => (typeof r.word === 'object' ? r.word?.meaningVi : ''))
      .filter((m): m is string => Boolean(m) && m !== correct);

    const fallbackFillers = [
      t('study.fallback_meaning_1', 'Learning & Growth'),
      t('study.fallback_meaning_2', 'Daily Communication'),
      t('study.fallback_meaning_3', 'Positive Habit'),
      t('study.fallback_meaning_4', 'Effective Method'),
    ];

    return createQuizChoices(correct, otherMeanings, fallbackFillers, word.id);
  }, [word, activeQueue, t]);

  const handleRate = useCallback(
    async (quality: 1 | 3 | 5, options?: { silent?: boolean }) => {
      if (!word || !currentReview || isSubmittingRef.current) return;
      isSubmittingRef.current = true;
      setIsSubmitting(true);

      // Lock the session queue before mutating so refetching /reviews/due cannot shift indices
      const lockedQueue = snapshotQueue?.key === sessionKey ? snapshotQueue.items : activeQueue;
      if (snapshotQueue?.key !== sessionKey) {
        setSnapshotQueue({ key: sessionKey, items: lockedQueue });
      }

      try {
        const ratingInfo =
          quality === 1
            ? { label: 'hard', color: '#fab1a0' }
            : quality === 3
              ? { label: 'medium', color: '#ffeaa7' }
              : { label: 'easy', color: '#55efc4' };

        if (!options?.silent) {
          if (quality >= 3) playSound('success');
          else playSound('pop');
        }

        await updateSRS({ reviewId: currentReview.id, quality }).unwrap();

        setResults((prev) => [
          ...prev,
          {
            word: word.word,
            rating: ratingInfo.label,
            color: ratingInfo.color,
          },
        ]);

        if (currentIndex < lockedQueue.length - 1) {
          resetInteractiveState({ flushAdvance: false });
          pendingAdvanceRef.current = true;
          pendingTimerRef.current = window.setTimeout(() => {
            pendingTimerRef.current = null;
            pendingAdvanceRef.current = false;
            setCurrentIndex((prev) => prev + 1);
            isSubmittingRef.current = false;
            setIsSubmitting(false);
          }, 350);
        } else {
          isSubmittingRef.current = false;
          setIsSubmitting(false);
          setIsFinished(true);
        }
      } catch (err) {
        console.error(err);
        isSubmittingRef.current = false;
        setIsSubmitting(false);
        showAlert(t('common.error'), t('study.update_progress_error'), 'error');
      }
    },
    [
      word,
      currentReview,
      snapshotQueue,
      sessionKey,
      activeQueue,
      playSound,
      updateSRS,
      currentIndex,
      resetInteractiveState,
      showAlert,
      t,
    ],
  );

  const handleQuizSelect = (choice: string) => {
    if (isQuizAnswered || isSubmittingRef.current || !word) return;
    setSelectedOption(choice);
    setIsQuizAnswered(true);

    const isCorrect = choice === word.meaningVi;
    clearPendingTimer();
    if (isCorrect) {
      playSound('success');
      pendingTimerRef.current = window.setTimeout(() => {
        pendingTimerRef.current = null;
        void handleRate(5, { silent: true });
      }, 900);
    } else {
      playSound('pop');
      pendingTimerRef.current = window.setTimeout(() => {
        pendingTimerRef.current = null;
        void handleRate(1, { silent: true });
      }, 1600);
    }
  };

  const handleWritingSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (writingFeedback !== 'idle' || isSubmittingRef.current || !word || !writingInput.trim()) return;

    const normalizedInput = writingInput.trim().toLowerCase();
    const normalizedWord = word.word.trim().toLowerCase();

    clearPendingTimer();
    if (normalizedInput === normalizedWord) {
      setWritingFeedback('correct');
      playSound('success');
      pendingTimerRef.current = window.setTimeout(() => {
        pendingTimerRef.current = null;
        void handleRate(5, { silent: true });
      }, 900);
    } else {
      setWritingFeedback('wrong');
      playSound('pop');
      pendingTimerRef.current = window.setTimeout(() => {
        pendingTimerRef.current = null;
        void handleRate(1, { silent: true });
      }, 1800);
    }
  };

  const handleFlipCard = () => {
    setIsFlipped((prev) => !prev);
    playSound('flip');
  };

  if (isFinished) {
    return (
      <div className="study-complete cute-card">
        <h2>{t('study.session_complete')}</h2>
        <p>{t('study.review_summary', { count: results.length })}</p>

        <div className="results-list">
          {results.map((res, i) => (
            <div key={`${res.word}-${i}`} className="result-item">
              <span className="res-word">{res.word}</span>
              <span className={`res-rating ${res.rating.toLowerCase()}`} style={{ backgroundColor: res.color }}>
                {t(`study.${res.rating.toLowerCase()}`)}
              </span>
            </div>
          ))}
        </div>

        <Button size="lg" onClick={onComplete}>{t('study.back_to_dashboard')}</Button>
      </div>
    );
  }

  if (isLoading && activeQueue.length === 0) {
    return (
      <div className="study-complete cute-card">
        <h2>{t('study.loading_words')}</h2>
      </div>
    );
  }

  if (isError && activeQueue.length === 0) {
    return (
      <div className="study-complete cute-card" role="alert">
        <h2>{t('common.error')}</h2>
        <p>{t('study.load_error', "Could not load today's study cards.")}</p>
        <Button variant="outline" onClick={() => refetch()}>{t('common.retry', 'Retry')}</Button>
      </div>
    );
  }

  if (activeQueue.length === 0) {
    return (
      <div className="study-complete cute-card">
        <h2>{studyQueryMode === 'weak' ? t('study.no_weak_words', 'No weak words to practice right now! 🎉') : t('study.no_words_due')}</h2>
        <p>{t('study.empty_study_desc')}</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center', marginTop: '8px' }}>
          <Button variant="primary" onClick={() => navigate('/decks')}>
            {t('dashboard.decks_title', 'Curated Decks')} ✨
          </Button>
          <Button variant="secondary" onClick={() => navigate('/library')}>
            {t('dashboard.library', 'Library')}
          </Button>
          <Button variant="outline" onClick={onComplete}>
            {t('study.back_to_dashboard')}
          </Button>
        </div>
      </div>
    );
  }

  if (!word) return <div>{t('common.loading')}</div>;

  const handleSpeakWord = (e: React.MouseEvent) => {
    e.stopPropagation();
    speakText(word.word, {
      voiceLang: audioSettings?.voiceLang,
      rate: audioSettings?.rate,
      pitch: audioSettings?.pitch,
      audioUrl: word.audioUrl,
    });
  };

  const maskedExample = word.example
    ? word.example.replace(new RegExp(escapeRegExp(word.word), 'gi'), '_____')
    : '';

  const wordTypeDisplay = word.type ? getTypeLabel(word.type, t, settingsData) : '';

  return (
    <div className="study-container">
      {studyQueryMode === 'weak' && (
        <div className="interactive-badge" style={{ alignSelf: 'center' }}>
          {t('study.weak_mode_banner', '🎯 Focusing on Weak Words')}
        </div>
      )}

      {/* Top Controls Header */}
      <div className="study-header">
        <div className="progress-bar">
          <div
            className="progress-fill"
            style={{ width: `${((currentIndex + 1) / activeQueue.length) * 100}%` }}
          ></div>
          <span>{currentIndex + 1} / {activeQueue.length}</span>
        </div>

        <button
          type="button"
          className="audio-toggle-btn"
          onClick={() => setAutoSpeakOverride(!autoSpeak)}
          title={t('study.toggle_auto_speak', 'Toggle auto-pronunciation')}
          aria-label={t('study.toggle_auto_speak', 'Toggle auto-pronunciation')}
          aria-pressed={autoSpeak}
          style={{ color: autoSpeak ? 'var(--primary)' : 'var(--text-muted)' }}
        >
          {autoSpeak ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>

        <button
          type="button"
          className="exit-study-btn"
          onClick={onComplete}
          title={t('study.exit_study')}
          aria-label={t('study.exit_study')}
        >
          <X size={20} />
        </button>
      </div>

      {/* Study Mode Selector Bar */}
      <div className="study-mode-selector">
        <button
          type="button"
          className={`mode-btn ${studyMode === 'flashcard' ? 'active' : ''}`}
          onClick={() => handleModeChange('flashcard')}
        >
          {t('study.mode_flashcard', '🃏 Flashcard')}
        </button>
        <button
          type="button"
          className={`mode-btn ${studyMode === 'quiz' ? 'active' : ''}`}
          onClick={() => handleModeChange('quiz')}
        >
          {t('study.mode_quiz', '📝 Quiz')}
        </button>
        <button
          type="button"
          className={`mode-btn ${studyMode === 'writing' ? 'active' : ''}`}
          onClick={() => handleModeChange('writing')}
        >
          {t('study.mode_writing', '✍️ Writing')}
        </button>
        <button
          type="button"
          className={`mode-btn ${studyMode === 'listening' ? 'active' : ''}`}
          onClick={() => handleModeChange('listening')}
        >
          {t('study.mode_listening', '🎧 Listening')}
        </button>
      </div>

      {/* MODE 1: FLASHCARD */}
      {studyMode === 'flashcard' && (
        <>
          <div
            className={`flashcard-container ${isFlipped ? 'flipped' : ''}`}
            role="button"
            tabIndex={0}
            aria-label={t('study.flip_card')}
            aria-pressed={isFlipped}
            onClick={handleFlipCard}
            onKeyDown={(event) => {
              if (event.target !== event.currentTarget) return;
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                handleFlipCard();
              }
            }}
          >
            <div className="flashcard-inner">
              {/* Front */}
              <div className="flashcard-face front-face">
                <Card className="flashcard-card">
                  <div className="card-top-bar">
                    <span className="card-hint">{t('study.front')}</span>
                    <button
                      type="button"
                      className="speaker-btn"
                      onClick={handleSpeakWord}
                      title={t('library.listen_pronunciation', 'Listen to pronunciation')}
                      aria-label={t('library.listen_pronunciation', 'Listen to pronunciation')}
                    >
                      <Volume2 size={22} />
                    </button>
                  </div>

                  {frontIsEnglish ? (
                    <>
                      <h1 className="flashcard-word">{word.word}</h1>
                      {word.phonetic && <span className="flashcard-phonetic">{word.phonetic}</span>}
                      {wordTypeDisplay && <span className="flashcard-type-tag">{wordTypeDisplay}</span>}
                    </>
                  ) : (
                    <h1 className="flashcard-word">{word.meaningVi}</h1>
                  )}
                  <div className="tap-hint">{t('study.tap_to_flip')}</div>
                </Card>
              </div>

              {/* Back */}
              <div className="flashcard-face back-face">
                <Card className="flashcard-card">
                  <div className="card-top-bar">
                    <span className="card-hint">{t('study.back')}</span>
                    <button
                      type="button"
                      className="speaker-btn"
                      onClick={handleSpeakWord}
                      title={t('library.listen_pronunciation', 'Listen to pronunciation')}
                      aria-label={t('library.listen_pronunciation', 'Listen to pronunciation')}
                    >
                      <Volume2 size={22} />
                    </button>
                  </div>

                  <div className="back-content">
                    {frontIsEnglish ? (
                      <>
                        <h1 className="back-word-title">{word.word}</h1>
                        <h2 className="back-vi">{word.meaningVi}</h2>
                      </>
                    ) : (
                      <>
                        <h1 className="back-word-title">{word.meaningVi}</h1>
                        <h2 className="back-vi">{word.word}</h2>
                      </>
                    )}
                    {word.example && (
                      <div className="back-example">
                        <strong>{t('words.example_label')}:</strong>
                        <p>"{word.example}"</p>
                      </div>
                    )}
                  </div>

                  <div className="rating-actions">
                    <button
                      type="button"
                      className="rate-btn hard"
                      disabled={isSubmitting}
                      onClick={(e) => { e.stopPropagation(); void handleRate(1); }}
                    >
                      <AlertTriangle size={20} />
                      <span>{t('study.hard')}</span>
                    </button>
                    <button
                      type="button"
                      className="rate-btn medium"
                      disabled={isSubmitting}
                      onClick={(e) => { e.stopPropagation(); void handleRate(3); }}
                    >
                      <Check size={20} />
                      <span>{t('study.medium')}</span>
                    </button>
                    <button
                      type="button"
                      className="rate-btn easy"
                      disabled={isSubmitting}
                      onClick={(e) => { e.stopPropagation(); void handleRate(5); }}
                    >
                      <Zap size={20} />
                      <span>{t('study.easy')}</span>
                    </button>
                  </div>
                </Card>
              </div>
            </div>
          </div>

          <div className="study-controls">
            <Button variant="outline" onClick={handleFlipCard}>
              <RotateCw size={20} /> {t('study.flip_card')}
            </Button>
          </div>
        </>
      )}

      {/* MODE 2: MULTIPLE CHOICE QUIZ */}
      {studyMode === 'quiz' && (
        <Card className="interactive-study-card">
          <div className="interactive-header">
            <span className="interactive-badge">{t('study.quiz_badge', 'Multiple Choice Quiz')}</span>
            <button
              type="button"
              className="speaker-btn"
              onClick={handleSpeakWord}
              aria-label={t('library.listen_pronunciation', 'Listen to pronunciation')}
            >
              <Volume2 size={22} />
            </button>
          </div>

          <div className="quiz-target-word">
            <h1>{word.word}</h1>
            {word.phonetic && <span className="target-phonetic">{word.phonetic}</span>}
            {wordTypeDisplay && <span className="flashcard-type-tag">{wordTypeDisplay}</span>}
          </div>

          <p className="quiz-prompt">{t('study.quiz_prompt', 'Choose the correct Vietnamese meaning:')}</p>

          <div className="quiz-options-grid">
            {quizChoices.map((choice, i) => {
              const isSelected = selectedOption === choice;
              const isCorrectAnswer = choice === word.meaningVi;
              let statusClass = '';

              if (isQuizAnswered) {
                if (isCorrectAnswer) statusClass = 'correct';
                else if (isSelected) statusClass = 'wrong';
              }

              return (
                <button
                  type="button"
                  key={`${choice}-${i}`}
                  disabled={isQuizAnswered || isSubmitting}
                  onClick={() => handleQuizSelect(choice)}
                  className={`quiz-option-btn ${statusClass}`}
                >
                  <span className="quiz-option-letter">{['A', 'B', 'C', 'D'][i]}</span>
                  <span className="quiz-option-text">{choice}</span>
                  {isQuizAnswered && isCorrectAnswer && <Check size={18} className="option-icon" />}
                  {isQuizAnswered && isSelected && !isCorrectAnswer && <X size={18} className="option-icon" />}
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {/* MODE 3: WRITING / SPELLING */}
      {studyMode === 'writing' && (
        <Card className="interactive-study-card">
          <div className="interactive-header">
            <span className="interactive-badge">{t('study.writing_badge', 'Type the English Word')}</span>
            <button
              type="button"
              className="speaker-btn"
              onClick={handleSpeakWord}
              aria-label={t('library.listen_pronunciation', 'Listen to pronunciation')}
            >
              <Volume2 size={22} />
            </button>
          </div>

          <div className="writing-prompt-box">
            <span className="writing-label">{t('study.writing_meaning_label', 'Vietnamese Meaning')}:</span>
            <h2 className="writing-vi-meaning">{word.meaningVi}</h2>
            {maskedExample && (
              <p className="writing-example-hint">
                💡 {t('words.example_label')}: "{maskedExample}"
              </p>
            )}
          </div>

          <form onSubmit={handleWritingSubmit} className="writing-form">
            <div className={`writing-input-wrapper ${writingFeedback}`}>
              <input
                type="text"
                autoFocus
                placeholder={`${t('study.writing_placeholder', 'Type the English word...')} (${word.word.charAt(0)}...)`}
                value={writingInput}
                onChange={(e) => setWritingInput(e.target.value)}
                disabled={writingFeedback !== 'idle' || isSubmitting}
                className="writing-input"
              />
              <button
                type="submit"
                disabled={!writingInput.trim() || writingFeedback !== 'idle' || isSubmitting}
                className="writing-submit-btn"
                aria-label={t('common.confirm')}
              >
                <Send size={18} />
              </button>
            </div>

            {writingFeedback === 'correct' && (
              <div className="feedback-banner success animate-pop">
                <Check size={18} /> {t('study.writing_correct_feedback', { word: word.word, defaultValue: `Correct! Answer: ${word.word}` })}
              </div>
            )}

            {writingFeedback === 'wrong' && (
              <div className="feedback-banner wrong animate-pop">
                <X size={18} /> {t('study.writing_wrong_feedback', { word: word.word, defaultValue: `Incorrect! Correct answer: ${word.word}` })}
              </div>
            )}
          </form>
        </Card>
      )}

      {/* MODE 4: LISTENING / DICTATION */}
      {studyMode === 'listening' && (
        <Card className="interactive-study-card">
          <div className="interactive-header">
            <span className="interactive-badge">{t('study.listening_badge', 'Listen & Choose Meaning')}</span>
            <span className="listening-counter">
              {t('study.listening_word_counter', {
                current: currentIndex + 1,
                total: activeQueue.length,
                defaultValue: `Word ${currentIndex + 1} / ${activeQueue.length}`,
              })}
            </span>
          </div>

          <div className="listening-hero">
            <button
              type="button"
              className="listening-play-btn"
              onClick={handleSpeakWord}
              aria-label={t('library.listen_pronunciation', 'Listen to pronunciation')}
            >
              <Volume2 size={44} />
            </button>
            <p className="listening-hint">{t('study.listening_play_hint', 'Tap to listen again')}</p>
          </div>

          <p className="quiz-prompt">{t('study.listening_prompt', 'Listen carefully and choose the correct meaning:')}</p>

          <div className="quiz-options-grid">
            {quizChoices.map((choice, i) => {
              const isSelected = selectedOption === choice;
              const isCorrectAnswer = choice === word.meaningVi;
              let statusClass = '';

              if (isQuizAnswered) {
                if (isCorrectAnswer) statusClass = 'correct';
                else if (isSelected) statusClass = 'wrong';
              }

              return (
                <button
                  type="button"
                  key={`${choice}-${i}`}
                  disabled={isQuizAnswered || isSubmitting}
                  onClick={() => handleQuizSelect(choice)}
                  className={`quiz-option-btn ${statusClass}`}
                >
                  <span className="quiz-option-letter">{['A', 'B', 'C', 'D'][i]}</span>
                  <span className="quiz-option-text">{choice}</span>
                  {isQuizAnswered && isCorrectAnswer && <Check size={18} className="option-icon" />}
                  {isQuizAnswered && isSelected && !isCorrectAnswer && <X size={18} className="option-icon" />}
                </button>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
};

export default StudyMode;
