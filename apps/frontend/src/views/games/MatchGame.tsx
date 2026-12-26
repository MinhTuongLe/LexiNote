import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Card from '../../components/Card';
import Button from '../../components/Button';
import { Trophy, RefreshCw, Timer } from 'lucide-react';
import BackButton from '../../components/BackButton';
import {
  useGetWordsQuery,
  useGetSettingsQuery,
  useRecordGameSessionFullMutation,
} from '../../store/apiSlice';
import { useTranslation } from 'react-i18next';
import { useSound } from '../../hooks/useSound';
import { speakText } from '../../utils/speech';
import Confetti from '../../components/Confetti';
import './MatchGame.css';
import type { Word } from '../../types';
import { createMatchGameSessionPayload } from './matchGameUtils';

const EMPTY_WORDS: Word[] = [];

interface MatchGameProps {
  onBack: () => void;
}

type GameItem = {
  id: string;
  wordId: number;
  text: string;
  meaningVi: string;
  audioUrl?: string;
  type: 'en' | 'vi';
};

function shuffleArray<T>(list: T[]): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const MatchGame: React.FC<MatchGameProps> = ({ onBack }) => {
  const { data: wordsData, isLoading, isError, refetch } = useGetWordsQuery({ limit: 200 });
  const { data: settingsData } = useGetSettingsQuery();
  const words = wordsData?.data ?? EMPTY_WORDS;
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { playSound } = useSound();
  const [recordGameSessionFull] = useRecordGameSessionFullMutation();

  const gameStartedAtRef = useRef<number | null>(null);
  const sessionSubmittedRef = useRef(false);
  const errorTimerRef = useRef<number | null>(null);
  const winTimerRef = useRef<number | null>(null);

  const [items, setItems] = useState<GameItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [matchedItemIds, setMatchedItemIds] = useState<Set<string>>(new Set());
  const [matchedWordIds, setMatchedWordIds] = useState<Set<number>>(new Set());
  const [errorIds, setErrorIds] = useState<[string, string] | null>(null);
  const [gameCompleted, setGameCompleted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [recordingError, setRecordingError] = useState(false);
  const [newPersonalBest, setNewPersonalBest] = useState(false);
  const [lastSessionPayload, setLastSessionPayload] = useState<ReturnType<typeof createMatchGameSessionPayload> | null>(null);

  const clearPendingTimers = useCallback(() => {
    if (errorTimerRef.current !== null) {
      window.clearTimeout(errorTimerRef.current);
      errorTimerRef.current = null;
    }
    if (winTimerRef.current !== null) {
      window.clearTimeout(winTimerRef.current);
      winTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearPendingTimers, [clearPendingTimers]);

  const saveGameSession = useCallback(async (payload: ReturnType<typeof createMatchGameSessionPayload>) => {
    try {
      const res = await recordGameSessionFull(payload).unwrap();
      setNewPersonalBest(Boolean(res?.newPersonalBest));
      setRecordingError(false);
    } catch {
      setRecordingError(true);
    }
  }, [recordGameSessionFull]);

  const initGame = useCallback(() => {
    if (words.length < 5) return;
    clearPendingTimers();

    const selectedWords = shuffleArray(words).slice(0, Math.min(6, words.length));
    const gameItems: GameItem[] = [];
    selectedWords.forEach((w) => {
      gameItems.push({
        id: `en_${w.id}`,
        wordId: w.id,
        text: w.word,
        meaningVi: w.meaningVi,
        audioUrl: w.audioUrl,
        type: 'en',
      });
      gameItems.push({
        id: `vi_${w.id}`,
        wordId: w.id,
        text: w.meaningVi,
        meaningVi: w.meaningVi,
        audioUrl: w.audioUrl,
        type: 'vi',
      });
    });

    setItems(shuffleArray(gameItems));
    setMatchedItemIds(new Set());
    setMatchedWordIds(new Set());
    setSelectedId(null);
    setErrorIds(null);
    setGameCompleted(false);
    setElapsedSeconds(0);
    setRecordingError(false);
    setNewPersonalBest(false);
    setLastSessionPayload(null);
    sessionSubmittedRef.current = false;
    gameStartedAtRef.current = Date.now();
  }, [words, clearPendingTimers]);

  useEffect(() => {
    const timer = window.setTimeout(initGame, 0);
    return () => window.clearTimeout(timer);
  }, [initGame]);

  // Live timer while game is active
  useEffect(() => {
    if (gameCompleted || items.length === 0) return undefined;
    const interval = window.setInterval(() => {
      if (sessionSubmittedRef.current) return;
      if (gameStartedAtRef.current !== null) {
        setElapsedSeconds(Math.floor((Date.now() - gameStartedAtRef.current) / 1000));
      }
    }, 500);
    return () => window.clearInterval(interval);
  }, [gameCompleted, items.length]);

  const finishGame = useCallback(
    (completedWordIds: number[]) => {
      if (sessionSubmittedRef.current) return;
      sessionSubmittedRef.current = true;
      const completedAt = Date.now();
      const startedAt = gameStartedAtRef.current ?? completedAt;
      setElapsedSeconds(Math.max(1, Math.round((completedAt - startedAt) / 1000)));
      playSound('win');

      const payload = createMatchGameSessionPayload(completedWordIds, startedAt, completedAt);
      setLastSessionPayload(payload);
      void saveGameSession(payload);

      winTimerRef.current = window.setTimeout(() => {
        winTimerRef.current = null;
        setGameCompleted(true);
      }, 500);
    },
    [playSound, saveGameSession],
  );

  const handleItemClick = (item: GameItem) => {
    if (matchedItemIds.has(item.id)) return;
    if (errorIds) return;

    playSound('click');

    if (selectedId === item.id) {
      setSelectedId(null);
      return;
    }

    if (!selectedId) {
      setSelectedId(item.id);
      return;
    }

    const selectedItem = items.find((i) => i.id === selectedId);
    if (!selectedItem) {
      setSelectedId(item.id);
      return;
    }

    // Same column click: switch selection
    if (selectedItem.type === item.type) {
      setSelectedId(item.id);
      return;
    }

    const enItem = selectedItem.type === 'en' ? selectedItem : item;
    const viItem = selectedItem.type === 'vi' ? selectedItem : item;
    const isMatch =
      selectedItem.wordId === item.wordId ||
      enItem.meaningVi.trim().toLowerCase() === viItem.text.trim().toLowerCase();

    if (isMatch) {
      playSound('success');
      speakText(enItem.text, {
        voiceLang: settingsData?.audio?.voiceLang,
        rate: settingsData?.audio?.rate,
        pitch: settingsData?.audio?.pitch,
        audioUrl: enItem.audioUrl,
      });

      const nextMatchedItemIds = new Set(matchedItemIds);
      nextMatchedItemIds.add(selectedItem.id);
      nextMatchedItemIds.add(item.id);

      const nextMatchedWordIds = new Set(matchedWordIds);
      nextMatchedWordIds.add(enItem.wordId);

      setMatchedItemIds(nextMatchedItemIds);
      setMatchedWordIds(nextMatchedWordIds);
      setSelectedId(null);

      // Run completion side-effects OUTSIDE state updater to avoid double calls in StrictMode
      if (nextMatchedItemIds.size === items.length) {
        finishGame(Array.from(nextMatchedWordIds));
      }
    } else {
      playSound('error');
      setErrorIds([selectedId, item.id]);
      errorTimerRef.current = window.setTimeout(() => {
        errorTimerRef.current = null;
        setSelectedId(null);
        setErrorIds(null);
      }, 600);
    }
  };

  if (isLoading) {
    return (
      <div className="match-game empty">
        <div style={{ textAlign: 'center', marginTop: '100px' }}>
          <h2>{t('games.loading_game')}</h2>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="match-game empty">
        <div className="page-back-wrapper" style={{ display: 'flex', alignItems: 'center', marginBottom: '16px', width: '100%' }}>
          <BackButton onClick={onBack} />
        </div>
        <Card className="game-over-card" role="alert">
          <h2>{t('common.error')}</h2>
          <p>{t('games.load_error', 'Could not load vocabulary for Match Game.')}</p>
          <Button variant="outline" onClick={() => refetch()}>
            {t('common.retry', 'Retry')}
          </Button>
        </Card>
      </div>
    );
  }

  if (words.length < 5) {
    return (
      <div className="match-game empty">
        <div className="page-back-wrapper" style={{ display: 'flex', alignItems: 'center', marginBottom: '16px', width: '100%' }}>
          <BackButton onClick={onBack} />
        </div>
        <Card className="game-over-card">
          <h2>{t('games.not_enough_words')}</h2>
          <p>{t('games.not_enough_words_desc')}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center', marginTop: '14px' }}>
            <Button variant="primary" onClick={() => navigate('/decks')}>
              {t('dashboard.decks_title', 'Curated Decks')} ✨
            </Button>
            <Button variant="secondary" onClick={() => navigate('/library')}>
              {t('dashboard.library', 'Library')}
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const renderItem = (item: GameItem) => {
    const isSelected = selectedId === item.id;
    const isMatched = matchedItemIds.has(item.id);
    const isErrorItem = errorIds?.includes(item.id);

    let className = `match-item ${isMatched ? '' : 'clickable'} ${item.type}-card `;
    if (isMatched) className += 'matched ';
    if (isSelected) className += 'selected ';
    if (isErrorItem) className += 'error ';

    return (
      <Card
        key={item.id}
        className={className}
        onClick={isMatched ? undefined : () => handleItemClick(item)}
      >
        {item.text}
      </Card>
    );
  };

  const totalPairs = items.length / 2;
  const matchedPairs = matchedItemIds.size / 2;

  return (
    <div className="match-game">
      {gameCompleted && <Confetti />}
      <div className="page-back-wrapper" style={{ display: 'flex', alignItems: 'center', marginBottom: '16px' }}>
        <BackButton onClick={onBack} />
      </div>
      <div className="match-header">
        <div className="match-title">
          <Trophy size={20} className="trophy-icon" />
          <h2>{t('games.match_game_title')}</h2>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="score" aria-label={t('games.timer_label', { seconds: elapsedSeconds, defaultValue: `Time: ${elapsedSeconds}s` })} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Timer size={16} /> {elapsedSeconds}s
          </div>
          <div className="score">
            {matchedPairs} / {totalPairs}
          </div>
        </div>
      </div>

      {gameCompleted ? (
        <Card className="game-over-card animate-pop">
          <h2>{t('games.game_win_title')}</h2>
          <p>{t('games.game_win_desc')}</p>
          <p style={{ fontWeight: 700, color: 'var(--primary)' }}>
            <Timer size={16} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            {t('games.timer_label', { seconds: elapsedSeconds, defaultValue: `Time: ${elapsedSeconds}s` })}
            {lastSessionPayload ? ` · ${t('games.score_label', { score: lastSessionPayload.score, defaultValue: `Score: ${lastSessionPayload.score}` })}` : ''}
          </p>
          {newPersonalBest && (
            <p style={{ fontWeight: 800, color: '#d97706', marginTop: 4 }}>
              🏆 {t('games.new_personal_best', 'New Personal Best!')}
            </p>
          )}
          {recordingError && (
            <div role="alert" className="session-recording-error" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
              <span>{t('games.save_score_error', 'Could not save your score to the leaderboard.')}</span>
              {lastSessionPayload && (
                <Button variant="outline" size="sm" onClick={() => void saveGameSession(lastSessionPayload)}>
                  {t('common.retry', 'Retry')}
                </Button>
              )}
            </div>
          )}
          <Button variant="primary" onClick={initGame} className="play-again-btn">
            <RefreshCw size={18} /> {t('games.play_again')}
          </Button>
        </Card>
      ) : (
        <div className="match-columns">
          <div className="match-column">
            <h3 className="column-title">{t('games.column_en')}</h3>
            <div className="match-list">
              {items.filter((i) => i.type === 'en').map(renderItem)}
            </div>
          </div>

          <div className="match-column">
            <h3 className="column-title">{t('games.column_vi')}</h3>
            <div className="match-list">
              {items.filter((i) => i.type === 'vi').map(renderItem)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MatchGame;
