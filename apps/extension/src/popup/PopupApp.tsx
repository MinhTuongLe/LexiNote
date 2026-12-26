import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  LogOut,
  PlusCircle,
  RefreshCw,
  Settings,
  Sparkles,
} from 'lucide-react';
import {
  AI_MODELS_BY_PROVIDER,
  AI_PROVIDER_KEY_PLACEHOLDERS,
  AI_PROVIDER_OPTIONS,
  DEFAULT_MODEL_BY_PROVIDER,
  DEFAULT_SETTINGS,
  WORD_TYPES,
} from '../shared/constants';
import type {
  AiModel,
  AiProvider,
  DueReviewItem,
  ExtensionLocale,
  ExtensionSettings,
  ExtensionStateSnapshot,
  GeminiModel,
} from '../shared/types';
import { getPopupStrings } from './i18n';
import './PopupApp.css';

type ActiveTab = 'add' | 'review' | 'settings';

async function sendBgMessage<T = unknown>(message: unknown): Promise<{
  ok: boolean;
  data?: T;
  queued?: boolean;
  error?: string;
  message?: string;
}> {
  return chrome.runtime.sendMessage(message);
}

const PopupApp: React.FC = () => {
  const [state, setState] = useState<ExtensionStateSnapshot>({
    auth: null,
    settings: { ...DEFAULT_SETTINGS },
    dueCount: 0,
    lastDueSyncAt: null,
    pendingQueueCount: 0,
    savedWordsCount: 0,
  });
  const [loadingState, setLoadingState] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('add');

  // Login form
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Quick Add form
  const [word, setWord] = useState('');
  const [meaningVi, setMeaningVi] = useState('');
  const [wordType, setWordType] = useState('noun');
  const [example, setExample] = useState('');
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveStatus, setSaveStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Mini Review
  const [dueCards, setDueCards] = useState<DueReviewItem[]>([]);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [reviewError, setReviewError] = useState('');

  // Settings draft
  const [settingsDraft, setSettingsDraft] = useState<ExtensionSettings>({ ...DEFAULT_SETTINGS });
  const [settingsNotice, setSettingsNotice] = useState('');
  const [syncWordsBusy, setSyncWordsBusy] = useState(false);

  const s = getPopupStrings(state.settings.locale);

  useEffect(() => {
    let cancelled = false;
    void sendBgMessage<ExtensionStateSnapshot>({ type: 'GET_STATE' })
      .then((res) => {
        if (!cancelled && res?.ok && res.data) {
          setState(res.data);
          setSettingsDraft(res.data.settings);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingState(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadDueReviews = useCallback(async () => {
    setReviewLoading(true);
    setReviewError('');
    setRevealed(false);
    try {
      const res = await sendBgMessage<DueReviewItem[]>({ type: 'GET_DUE_REVIEWS', forceRefresh: true });
      if (res?.ok && Array.isArray(res.data)) {
        setDueCards(res.data);
        setState((prev) => ({ ...prev, dueCount: res.data!.length }));
      } else {
        setReviewError(res?.error || 'Could not load due reviews.');
      }
    } catch {
      setReviewError('Could not load due reviews.');
    } finally {
      setReviewLoading(false);
    }
  }, []);

  const handleTabChange = (tab: ActiveTab) => {
    setActiveTab(tab);
    setSaveStatus(null);
    setSettingsNotice('');
    if (tab === 'review') {
      void loadDueReviews();
    }
  };

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) return;
    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await sendBgMessage<ExtensionStateSnapshot>({
        type: 'LOGIN',
        email: email.trim(),
        password,
      });
      if (res?.ok && res.data) {
        setState(res.data);
        setSettingsDraft(res.data.settings);
        setPassword('');
      } else {
        setAuthError(res?.error || 'Invalid credentials.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    const res = await sendBgMessage<ExtensionStateSnapshot>({ type: 'LOGOUT' });
    if (res?.ok && res.data) {
      setState(res.data);
      setDueCards([]);
    }
  };

  const handleQuickSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!word.trim() || !meaningVi.trim()) return;
    setSaveBusy(true);
    setSaveStatus(null);
    try {
      const res = await sendBgMessage({
        type: 'SAVE_WORD',
        payload: {
          word: word.trim(),
          meaningVi: meaningVi.trim(),
          type: wordType,
          example: example.trim() || undefined,
        },
      });
      if (res?.ok) {
        setWord('');
        setMeaningVi('');
        setExample('');
        setSaveStatus({
          kind: 'ok',
          text: res.queued ? s.queuedOk : s.savedOk,
        });
        if (res.queued) {
          setState((prev) => ({ ...prev, pendingQueueCount: prev.pendingQueueCount + 1 }));
        }
      } else {
        setSaveStatus({ kind: 'err', text: res?.error || 'Failed to save word.' });
      }
    } finally {
      setSaveBusy(false);
    }
  };

  const handleSubmitReview = async (quality: number) => {
    const card = dueCards[0];
    if (!card) return;
    const res = await sendBgMessage({
      type: 'SUBMIT_REVIEW',
      reviewId: card.id,
      quality,
    });
    if (res?.ok) {
      setDueCards((prev) => prev.slice(1));
      setState((prev) => ({ ...prev, dueCount: Math.max(0, prev.dueCount - 1) }));
      setRevealed(false);
    }
  };

  const handleSaveSettings = async (event: React.FormEvent) => {
    event.preventDefault();
    const res = await sendBgMessage<ExtensionSettings>({
      type: 'UPDATE_SETTINGS',
      settings: settingsDraft,
    });
    if (res?.ok && res.data) {
      setState((prev) => ({ ...prev, settings: res.data! }));
      setSettingsDraft(res.data);
      setSettingsNotice(getPopupStrings(res.data.locale).settingsSaved);
      if (res.data.highlightSavedWords) {
        const snapshot = await sendBgMessage<ExtensionStateSnapshot>({ type: 'GET_STATE' });
        if (snapshot?.ok && snapshot.data) {
          setState(snapshot.data);
        }
      }
    }
  };

  const handleRefreshSavedWords = async () => {
    setSyncWordsBusy(true);
    try {
      const res = await sendBgMessage<{ words: unknown[] }>({
        type: 'GET_SAVED_WORDS',
        forceRefresh: true,
      });
      if (res?.ok && Array.isArray(res.data?.words)) {
        setState((prev) => ({ ...prev, savedWordsCount: res.data!.words.length }));
      }
    } finally {
      setSyncWordsBusy(false);
    }
  };

  const handleFlushQueue = async () => {
    const res = await sendBgMessage<{ synced: number; remaining: number }>({
      type: 'FLUSH_QUEUE',
    });
    if (res?.ok && res.data) {
      setState((prev) => ({ ...prev, pendingQueueCount: res.data!.remaining }));
    }
  };

  const openWebPath = (path: string) => {
    const base = (state.settings.webAppUrl || DEFAULT_SETTINGS.webAppUrl).replace(/\/+$/, '');
    void chrome.tabs.create({ url: `${base}${path}` });
  };

  const rootClass = `ext-root ${state.settings.darkTheme ? 'dark' : ''}`;

  if (loadingState) {
    return (
      <div className={rootClass}>
        <div className="ext-loading">LexiNote...</div>
      </div>
    );
  }

  return (
    <div className={rootClass}>
      <header className="ext-header">
        <div className="ext-brand">
          <Sparkles size={18} className="ext-brand-icon" />
          <div>
            <h1>LexiNote</h1>
            <p>{s.subtitle}</p>
          </div>
        </div>
        <div className="ext-header-actions">
          <button
            type="button"
            className="ext-icon-btn"
            onClick={() => openWebPath('/dashboard')}
            title={s.openWeb}
            aria-label={s.openWeb}
          >
            <ExternalLink size={15} />
          </button>
          {state.auth && (
            <button
              type="button"
              className="ext-icon-btn"
              onClick={handleLogout}
              title={s.logout}
              aria-label={s.logout}
            >
              <LogOut size={15} />
            </button>
          )}
        </div>
      </header>

      {!state.auth ? (
        <main className="ext-body">
          <form className="ext-form" onSubmit={handleLogin}>
            <div className="ext-field">
              <label htmlFor="ext-email">{s.email}</label>
              <input
                id="ext-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <div className="ext-field">
              <label htmlFor="ext-password">{s.password}</label>
              <input
                id="ext-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
            {authError && (
              <div role="alert" className="ext-alert err">
                {authError}
              </div>
            )}
            <button type="submit" className="ext-btn primary" disabled={authLoading}>
              {authLoading ? s.signingIn : s.signIn}
            </button>
          </form>

          <div className="ext-sync-card">
            <p>{s.syncFromWebHint}</p>
            <button
              type="button"
              className="ext-btn secondary"
              onClick={() => openWebPath('/settings')}
            >
              {s.openWebSettings}
            </button>
          </div>
        </main>
      ) : (
        <>
          <div className="ext-user-bar">
            <span className="ext-user-pill">
              <span>{state.auth.user.avatar || '✨'}</span>
              <strong>{state.auth.user.fullName}</strong>
            </span>
            <span className="ext-due-pill">
              Due: <strong>{state.dueCount}</strong>
            </span>
          </div>

          {state.pendingQueueCount > 0 && (
            <div className="ext-queue-bar">
              <span>
                {state.pendingQueueCount} {s.pendingQueue}
              </span>
              <button type="button" className="ext-link-btn" onClick={handleFlushQueue}>
                <RefreshCw size={12} /> {s.syncNow}
              </button>
            </div>
          )}

          <nav className="ext-tabs" aria-label="Extension sections">
            <button
              type="button"
              className={`ext-tab ${activeTab === 'add' ? 'active' : ''}`}
              onClick={() => handleTabChange('add')}
            >
              <PlusCircle size={14} /> {s.tabAdd}
            </button>
            <button
              type="button"
              className={`ext-tab ${activeTab === 'review' ? 'active' : ''}`}
              onClick={() => handleTabChange('review')}
            >
              <BookOpen size={14} /> {s.tabReview}
            </button>
            <button
              type="button"
              className={`ext-tab ${activeTab === 'settings' ? 'active' : ''}`}
              onClick={() => handleTabChange('settings')}
            >
              <Settings size={14} /> {s.tabSettings}
            </button>
          </nav>

          <main className="ext-body">
            {activeTab === 'add' && (
              <form className="ext-form" onSubmit={handleQuickSave}>
                <div className="ext-field">
                  <label htmlFor="ext-word">{s.englishWord}</label>
                  <input
                    id="ext-word"
                    required
                    value={word}
                    onChange={(e) => setWord(e.target.value)}
                    placeholder="resilience"
                  />
                </div>
                <div className="ext-field">
                  <label htmlFor="ext-meaning">{s.meaningVi}</label>
                  <input
                    id="ext-meaning"
                    required
                    value={meaningVi}
                    onChange={(e) => setMeaningVi(e.target.value)}
                    placeholder="khả năng phục hồi"
                  />
                </div>
                <div className="ext-field">
                  <label htmlFor="ext-type">{s.wordType}</label>
                  <select
                    id="ext-type"
                    value={wordType}
                    onChange={(e) => setWordType(e.target.value)}
                  >
                    {WORD_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ext-field">
                  <label htmlFor="ext-example">{s.example}</label>
                  <textarea
                    id="ext-example"
                    rows={2}
                    value={example}
                    onChange={(e) => setExample(e.target.value)}
                    placeholder="Resilience helps learners recover quickly."
                  />
                </div>
                {saveStatus && (
                  <div role="status" className={`ext-alert ${saveStatus.kind}`}>
                    {saveStatus.text}
                  </div>
                )}
                <button type="submit" className="ext-btn primary" disabled={saveBusy}>
                  {saveBusy ? s.saving : s.saveWord}
                </button>
              </form>
            )}

            {activeTab === 'review' && (
              <div className="ext-review-panel">
                {reviewLoading ? (
                  <p className="ext-muted">Loading due cards...</p>
                ) : reviewError ? (
                  <div role="alert" className="ext-alert err">
                    {reviewError}
                  </div>
                ) : dueCards.length === 0 ? (
                  <div className="ext-empty-card">
                    <p>{s.dueEmpty}</p>
                  </div>
                ) : (
                  <div className="ext-flashcard">
                    <div className="ext-card-word">{dueCards[0].word.word}</div>
                    {dueCards[0].word.phonetic && (
                      <div className="ext-card-phonetic">{dueCards[0].word.phonetic}</div>
                    )}
                    {revealed ? (
                      <>
                        <div className="ext-card-meaning">{dueCards[0].word.meaningVi}</div>
                        {dueCards[0].word.example && (
                          <div className="ext-card-example">"{dueCards[0].word.example}"</div>
                        )}
                        <div className="ext-rate-row">
                          <button
                            type="button"
                            className="ext-btn danger"
                            onClick={() => handleSubmitReview(1)}
                          >
                            {s.rateAgain}
                          </button>
                          <button
                            type="button"
                            className="ext-btn secondary"
                            onClick={() => handleSubmitReview(4)}
                          >
                            {s.rateGood}
                          </button>
                          <button
                            type="button"
                            className="ext-btn primary"
                            onClick={() => handleSubmitReview(5)}
                          >
                            {s.rateEasy}
                          </button>
                        </div>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="ext-btn secondary"
                        onClick={() => setRevealed(true)}
                      >
                        {s.revealMeaning}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'settings' && (
              <form className="ext-form" onSubmit={handleSaveSettings}>
                <label className="ext-checkbox-row">
                  <input
                    type="checkbox"
                    checked={settingsDraft.quickWidgetEnabled}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        quickWidgetEnabled: e.target.checked,
                      }))
                    }
                  />
                  <span>{s.quickWidgetToggle}</span>
                </label>

                <label className="ext-checkbox-row">
                  <input
                    type="checkbox"
                    checked={settingsDraft.highlightSavedWords}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        highlightSavedWords: e.target.checked,
                      }))
                    }
                  />
                  <span>{s.highlightSavedWordsToggle}</span>
                </label>

                {settingsDraft.highlightSavedWords && (
                  <div className="ext-highlight-meta">
                    <span>
                      {state.savedWordsCount} {s.highlightCachedLabel}
                    </span>
                    <button
                      type="button"
                      className="ext-inline-btn"
                      onClick={handleRefreshSavedWords}
                      disabled={syncWordsBusy}
                    >
                      <RefreshCw size={12} />
                      {syncWordsBusy ? s.highlightSyncing : s.highlightSyncBtn}
                    </button>
                  </div>
                )}

                <div className="ext-field">
                  <label htmlFor="ext-ai-provider">{s.providerLabel}</label>
                  <select
                    id="ext-ai-provider"
                    value={settingsDraft.aiProvider}
                    onChange={(e) => {
                      const nextProvider = e.target.value as AiProvider;
                      const nextModel = DEFAULT_MODEL_BY_PROVIDER[nextProvider];
                      setSettingsDraft((prev) => ({
                        ...prev,
                        aiProvider: nextProvider,
                        aiModel: nextModel,
                        ...(nextProvider === 'gemini'
                          ? { geminiModel: nextModel as GeminiModel }
                          : {}),
                      }));
                    }}
                  >
                    {AI_PROVIDER_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ext-field">
                  <label htmlFor="ext-ai-key">{s.byokTitle}</label>
                  <input
                    id="ext-ai-key"
                    type="password"
                    autoComplete="off"
                    value={settingsDraft.aiApiKey}
                    onChange={(e) => {
                      const nextKey = e.target.value;
                      setSettingsDraft((prev) => ({
                        ...prev,
                        aiApiKey: nextKey,
                        ...(prev.aiProvider === 'gemini' ? { geminiApiKey: nextKey } : {}),
                      }));
                    }}
                    placeholder={`${s.byokPlaceholder} (${AI_PROVIDER_KEY_PLACEHOLDERS[settingsDraft.aiProvider]})`}
                  />
                </div>

                <div className="ext-field">
                  <label htmlFor="ext-ai-model">{s.modelLabel}</label>
                  <select
                    id="ext-ai-model"
                    value={settingsDraft.aiModel}
                    onChange={(e) => {
                      const nextModel = e.target.value as AiModel;
                      setSettingsDraft((prev) => ({
                        ...prev,
                        aiModel: nextModel,
                        ...(prev.aiProvider === 'gemini'
                          ? { geminiModel: nextModel as GeminiModel }
                          : {}),
                      }));
                    }}
                  >
                    {(AI_MODELS_BY_PROVIDER[settingsDraft.aiProvider] || AI_MODELS_BY_PROVIDER.gemini).map(
                      (m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ),
                    )}
                  </select>
                </div>

                <div className="ext-two-col">
                  <div className="ext-field">
                    <label htmlFor="ext-locale">{s.languageLabel}</label>
                    <select
                      id="ext-locale"
                      value={settingsDraft.locale}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          locale: e.target.value as ExtensionLocale,
                        }))
                      }
                    >
                      <option value="en">English</option>
                      <option value="vi">Tiếng Việt</option>
                    </select>
                  </div>

                  <label className="ext-checkbox-row compact">
                    <input
                      type="checkbox"
                      checked={settingsDraft.darkTheme}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          darkTheme: e.target.checked,
                        }))
                      }
                    />
                    <span>{s.darkThemeLabel}</span>
                  </label>
                </div>

                {settingsNotice && (
                  <div role="status" className="ext-alert ok">
                    {settingsNotice}
                  </div>
                )}

                <button type="submit" className="ext-btn primary">
                  {s.saveSettings}
                </button>
              </form>
            )}
          </main>
        </>
      )}
    </div>
  );
};

export default PopupApp;
