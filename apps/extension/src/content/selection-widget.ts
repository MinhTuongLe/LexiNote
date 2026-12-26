import { AI_PROVIDER_BADGE_LABELS, STORAGE_KEYS, WORD_TYPES } from '../shared/constants';
import { classifySelection, extractContextSentence, normalizeWordType } from '../shared/textUtils';
import { clearSavedWordHighlights, highlightSavedWordsInDocument } from './highlighter';
import type {
  AiExtractedWord,
  AiExtractResult,
  ExtensionStateSnapshot,
  LookupResult,
  SavedWordGloss,
} from '../shared/types';

const HOST_ID = 'lexinote-extension-shadow-host';

const SHADOW_STYLES = `
  :host {
    all: initial;
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
  }
  * {
    box-sizing: border-box;
  }
  .ln-pill {
    position: fixed;
    z-index: 2147483646;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 11px;
    border-radius: 999px;
    border: 2px solid #33272A;
    background: #FF8BA7;
    color: #33272A;
    font-size: 12px;
    font-weight: 800;
    cursor: pointer;
    box-shadow: 3px 3px 0 #33272A;
    transition: transform 0.12s ease;
  }
  .ln-pill:hover {
    transform: translate(-1px, -1px);
  }
  .ln-card {
    position: fixed;
    z-index: 2147483647;
    width: 340px;
    max-width: calc(100vw - 24px);
    max-height: 460px;
    overflow-y: auto;
    background: #FFF9F0;
    color: #33272A;
    border: 3px solid #33272A;
    border-radius: 16px;
    box-shadow: 6px 6px 0 #33272A;
    padding: 14px;
    font-size: 13px;
    line-height: 1.4;
  }
  .ln-card.dark {
    background: #262231;
    color: #F7F2FA;
    border-color: #554C66;
    box-shadow: 6px 6px 0 #120F18;
  }
  .ln-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 10px;
    padding-bottom: 8px;
    border-bottom: 2px dashed rgba(51, 39, 42, 0.2);
  }
  .ln-card.dark .ln-header {
    border-bottom-color: rgba(247, 242, 250, 0.2);
  }
  .ln-title {
    font-weight: 800;
    font-size: 14px;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .ln-close {
    background: transparent;
    border: 2px solid currentColor;
    color: inherit;
    border-radius: 8px;
    width: 26px;
    height: 26px;
    cursor: pointer;
    font-weight: 800;
    line-height: 1;
  }
  .ln-field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-bottom: 9px;
  }
  .ln-field label {
    font-size: 11px;
    font-weight: 800;
    text-transform: uppercase;
    opacity: 0.75;
  }
  .ln-input, .ln-select, .ln-textarea {
    width: 100%;
    padding: 7px 9px;
    border: 2px solid #33272A;
    border-radius: 10px;
    background: #FFFFFF;
    color: #33272A;
    font-size: 13px;
    font-family: inherit;
  }
  .ln-card.dark .ln-input,
  .ln-card.dark .ln-select,
  .ln-card.dark .ln-textarea {
    background: #1C1924;
    color: #F7F2FA;
    border-color: #554C66;
  }
  .ln-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .ln-hint {
    font-size: 11.5px;
    opacity: 0.8;
    margin-bottom: 8px;
    padding: 6px 8px;
    border-radius: 8px;
    background: rgba(255, 211, 182, 0.35);
  }
  .ln-card.dark .ln-hint {
    background: rgba(124, 82, 67, 0.35);
  }
  .ln-btn-row {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 10px;
  }
  .ln-btn {
    padding: 7px 12px;
    border-radius: 10px;
    border: 2px solid #33272A;
    font-weight: 800;
    font-size: 12.5px;
    cursor: pointer;
    box-shadow: 2px 2px 0 #33272A;
    font-family: inherit;
  }
  .ln-btn-primary {
    background: #FF8BA7;
    color: #33272A;
  }
  .ln-btn-secondary {
    background: #A8E6CF;
    color: #33272A;
  }
  .ln-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .ln-status {
    margin-top: 8px;
    padding: 7px 9px;
    border-radius: 9px;
    font-size: 12px;
    font-weight: 700;
    border: 2px solid #33272A;
  }
  .ln-status.ok {
    background: #A8E6CF;
    color: #33272A;
  }
  .ln-status.err {
    background: rgba(225, 29, 72, 0.14);
    color: #E11D48;
    border-color: #E11D48;
  }
  .ln-badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 800;
    border: 1.5px solid #33272A;
    background: #A8E6CF;
    color: #33272A;
  }
  .ln-badge.heuristic {
    background: #FFD3B6;
  }
  .ln-extract-list {
    display: flex;
    flex-direction: column;
    gap: 7px;
    max-height: 220px;
    overflow-y: auto;
    margin-top: 8px;
  }
  .ln-extract-item {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 8px;
    border: 2px solid #33272A;
    border-radius: 10px;
    background: #FFFFFF;
    color: #33272A;
    cursor: pointer;
  }
  .ln-card.dark .ln-extract-item {
    background: #1C1924;
    color: #F7F2FA;
    border-color: #554C66;
  }
`;

let shadowRoot: ShadowRoot | null = null;
let container: HTMLDivElement | null = null;
let quickWidgetEnabled = true;
let highlightSavedWordsEnabled = false;
let webAppUrlPref = 'https://lexi-note.vercel.app';
let darkTheme = false;

function ensureShadowContainer(): HTMLDivElement {
  let host = document.getElementById(HOST_ID);
  if (!host) {
    host = document.createElement('div');
    host.id = HOST_ID;
    document.documentElement.appendChild(host);
    shadowRoot = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = SHADOW_STYLES;
    shadowRoot.appendChild(style);

    container = document.createElement('div');
    shadowRoot.appendChild(container);
  }
  return container!;
}

function clearWidget(): void {
  if (container) {
    container.innerHTML = '';
  }
}

function clampPosition(x: number, y: number, width: number, height: number) {
  const left = Math.max(12, Math.min(window.innerWidth - width - 12, x));
  const top = Math.max(12, Math.min(window.innerHeight - height - 12, y));
  return { left, top };
}

function getActiveSelectionInfo(): { text: string; context: string; rect: DOMRect | null } {
  const sel = window.getSelection();
  const text = (sel?.toString() || '').replace(/\s+/g, ' ').trim();
  if (!text) return { text: '', context: '', rect: null };

  let contextNode: Node | null = sel?.anchorNode ?? null;
  let anchorText = contextNode?.textContent || '';
  const blockTags = new Set(['P', 'LI', 'DIV', 'BLOCKQUOTE', 'ARTICLE', 'SECTION', 'TD']);
  while (contextNode && anchorText.trim().length < Math.max(40, text.length + 15)) {
    const parent: HTMLElement | null = contextNode.parentElement;
    if (!parent || parent === document.body) break;
    anchorText = parent.textContent || anchorText;
    contextNode = parent;
    if (blockTags.has(parent.tagName)) break;
  }

  const context = extractContextSentence(anchorText, text);
  const rect = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).getBoundingClientRect() : null;
  return { text, context, rect };
}

async function syncPageHighlights(): Promise<void> {
  if (!highlightSavedWordsEnabled) {
    clearSavedWordHighlights();
    return;
  }
  try {
    const res = (await chrome.runtime.sendMessage({ type: 'GET_SAVED_WORDS' })) as {
      ok?: boolean;
      data?: { words?: SavedWordGloss[] };
    };
    const words = res?.ok && Array.isArray(res.data?.words) ? res.data.words : [];
    highlightSavedWordsInDocument(words, {
      darkTheme,
      webAppUrl: webAppUrlPref,
    });
  } catch {
    // Ignore when extension reloads or tab is closing.
  }
}

async function refreshPreferences(applyHighlights = false): Promise<void> {
  try {
    const res = (await chrome.runtime.sendMessage({ type: 'GET_STATE' })) as {
      ok?: boolean;
      data?: ExtensionStateSnapshot;
    };
    if (res?.ok && res.data) {
      quickWidgetEnabled = res.data.settings.quickWidgetEnabled;
      highlightSavedWordsEnabled = Boolean(res.data.settings.highlightSavedWords);
      webAppUrlPref = res.data.settings.webAppUrl || webAppUrlPref;
      darkTheme = res.data.settings.darkTheme;
      if (applyHighlights) {
        await syncPageHighlights();
      }
    }
  } catch {
    // Ignore when extension reloads.
  }
}

async function openSaveCard(
  selectedText: string,
  contextSentence: string,
  rect: DOMRect | null,
): Promise<void> {
  await refreshPreferences();
  const root = ensureShadowContainer();
  clearWidget();

  const pos = clampPosition(
    rect ? rect.left : window.innerWidth - 360,
    rect ? rect.bottom + 8 : 60,
    340,
    380,
  );

  const card = document.createElement('div');
  card.className = `ln-card ${darkTheme ? 'dark' : ''}`;
  card.style.left = `${pos.left}px`;
  card.style.top = `${pos.top}px`;

  card.innerHTML = `
    <div class="ln-header">
      <div class="ln-title">✨ Save to LexiNote</div>
      <button type="button" class="ln-close" aria-label="Close">×</button>
    </div>
    <div class="ln-field">
      <label>Word / Phrase</label>
      <input class="ln-input" id="ln-word" value="" />
    </div>
    <div class="ln-row">
      <div class="ln-field">
        <label>Type</label>
        <select class="ln-select" id="ln-type"></select>
      </div>
      <div class="ln-field">
        <label>Phonetic</label>
        <input class="ln-input" id="ln-phonetic" placeholder="/.../" />
      </div>
    </div>
    <div class="ln-hint" id="ln-dict-hint" style="display:none"></div>
    <div class="ln-field">
      <label>Vietnamese Meaning</label>
      <input class="ln-input" id="ln-meaning" placeholder="Enter meaning..." />
    </div>
    <div class="ln-field">
      <label>Context Example</label>
      <textarea class="ln-textarea" id="ln-example" rows="2"></textarea>
    </div>
    <div class="ln-btn-row">
      <button type="button" class="ln-btn ln-btn-primary" id="ln-save-btn">Save Word</button>
    </div>
    <div id="ln-status"></div>
  `;

  root.appendChild(card);

  const wordInput = card.querySelector<HTMLInputElement>('#ln-word')!;
  const typeSelect = card.querySelector<HTMLSelectElement>('#ln-type')!;
  const phoneticInput = card.querySelector<HTMLInputElement>('#ln-phonetic')!;
  const meaningInput = card.querySelector<HTMLInputElement>('#ln-meaning')!;
  const exampleInput = card.querySelector<HTMLTextAreaElement>('#ln-example')!;
  const dictHint = card.querySelector<HTMLDivElement>('#ln-dict-hint')!;
  const saveBtn = card.querySelector<HTMLButtonElement>('#ln-save-btn')!;
  const statusEl = card.querySelector<HTMLDivElement>('#ln-status')!;
  const closeBtn = card.querySelector<HTMLButtonElement>('.ln-close')!;

  wordInput.value = selectedText;
  exampleInput.value = contextSentence;

  for (const wordType of WORD_TYPES) {
    const opt = document.createElement('option');
    opt.value = wordType;
    opt.textContent = wordType;
    typeSelect.appendChild(opt);
  }
  typeSelect.value = 'other';

  closeBtn.addEventListener('click', clearWidget);

  let audioUrl = '';

  // Auto-lookup phonetic, POS, English definition, and Vietnamese translation
  meaningInput.placeholder = 'Translating...';
  try {
    const lookupRes = (await chrome.runtime.sendMessage({
      type: 'LOOKUP_WORD',
      word: selectedText,
      contextSentence,
    })) as { ok?: boolean; data?: LookupResult };
    if (lookupRes?.ok && lookupRes.data) {
      if (lookupRes.data.phonetic) phoneticInput.value = lookupRes.data.phonetic;
      if (lookupRes.data.type) typeSelect.value = normalizeWordType(lookupRes.data.type);
      if (lookupRes.data.audioUrl) audioUrl = lookupRes.data.audioUrl;
      if (lookupRes.data.definitionEn) {
        dictHint.style.display = 'block';
        dictHint.textContent = lookupRes.data.sourceLabel
          ? `EN: ${lookupRes.data.definitionEn} · ${lookupRes.data.sourceLabel}`
          : `EN: ${lookupRes.data.definitionEn}`;
      }
      if (lookupRes.data.meaningViSuggestion && !meaningInput.value.trim()) {
        meaningInput.value = lookupRes.data.meaningViSuggestion;
      }
    }
  } catch {
    // Non-blocking lookup
  } finally {
    meaningInput.placeholder = 'Enter Vietnamese meaning...';
  }

  saveBtn.addEventListener('click', async () => {
    const word = wordInput.value.trim();
    const meaningVi = meaningInput.value.trim() || dictHint.textContent?.replace(/^EN:\s*/, '') || word;
    if (!word) return;

    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    statusEl.innerHTML = '';

    try {
      const res = (await chrome.runtime.sendMessage({
        type: 'SAVE_WORD',
        payload: {
          word,
          meaningVi,
          type: typeSelect.value || 'other',
          phonetic: phoneticInput.value.trim() || undefined,
          example: exampleInput.value.trim() || undefined,
          audioUrl: audioUrl || undefined,
        },
      })) as { ok?: boolean; queued?: boolean; error?: string; message?: string };

      if (res?.ok) {
        statusEl.className = 'ln-status ok';
        statusEl.textContent = res.queued
          ? res.message || 'Queued locally for sync!'
          : `Saved "${word}" to LexiNote!`;
        saveBtn.textContent = 'Saved ✓';
        window.setTimeout(clearWidget, 1400);
      } else {
        statusEl.className = 'ln-status err';
        statusEl.textContent = res?.error || 'Could not save word.';
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save Word';
      }
    } catch {
      statusEl.className = 'ln-status err';
      statusEl.textContent = 'Could not reach LexiNote extension.';
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Word';
    }
  });
}

async function openExtractCard(passageText: string, rect: DOMRect | null): Promise<void> {
  await refreshPreferences();
  const root = ensureShadowContainer();
  clearWidget();

  const pos = clampPosition(
    rect ? rect.left : window.innerWidth - 360,
    rect ? rect.bottom + 8 : 60,
    340,
    420,
  );

  const card = document.createElement('div');
  card.className = `ln-card ${darkTheme ? 'dark' : ''}`;
  card.style.left = `${pos.left}px`;
  card.style.top = `${pos.top}px`;

  card.innerHTML = `
    <div class="ln-header">
      <div class="ln-title">✨ AI Smart Extract <span id="ln-source"></span></div>
      <button type="button" class="ln-close" aria-label="Close">×</button>
    </div>
    <div id="ln-body">Analyzing passage with LexiNote AI...</div>
    <div class="ln-btn-row" id="ln-footer" style="display:none">
      <button type="button" class="ln-btn ln-btn-secondary" id="ln-import-btn">Add Selected</button>
    </div>
    <div id="ln-status"></div>
  `;

  root.appendChild(card);

  const bodyEl = card.querySelector<HTMLDivElement>('#ln-body')!;
  const sourceEl = card.querySelector<HTMLSpanElement>('#ln-source')!;
  const footerEl = card.querySelector<HTMLDivElement>('#ln-footer')!;
  const importBtn = card.querySelector<HTMLButtonElement>('#ln-import-btn')!;
  const statusEl = card.querySelector<HTMLDivElement>('#ln-status')!;
  card.querySelector<HTMLButtonElement>('.ln-close')!.addEventListener('click', clearWidget);

  try {
    const res = (await chrome.runtime.sendMessage({
      type: 'AI_EXTRACT',
      text: passageText,
      maxWords: 8,
    })) as { ok?: boolean; data?: AiExtractResult; error?: string };

    if (!res?.ok || !res.data?.words?.length) {
      bodyEl.textContent = res?.error || 'No key vocabulary words found. Sign in via LexiNote popup first.';
      return;
    }

    const words: AiExtractedWord[] = res.data.words;
    const source = res.data.source;
    const isAiProvider = Boolean(source && source !== 'heuristic');
    const sourceLabel =
      isAiProvider && source && source !== 'heuristic'
        ? AI_PROVIDER_BADGE_LABELS[source] || 'AI'
        : 'Heuristic';
    sourceEl.textContent = '';
    const badgeEl = document.createElement('span');
    badgeEl.className = `ln-badge ${isAiProvider ? '' : 'heuristic'}`;
    badgeEl.textContent = sourceLabel;
    sourceEl.appendChild(badgeEl);

    const selected = new Set<number>(words.map((_, i) => i));
    const listEl = document.createElement('div');
    listEl.className = 'ln-extract-list';

    words.forEach((item, idx) => {
      const label = document.createElement('label');
      label.className = 'ln-extract-item';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = true;
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) selected.add(idx);
        else selected.delete(idx);
        importBtn.disabled = selected.size === 0;
        importBtn.textContent = `Add ${selected.size} words`;
      });

      const content = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = item.word;
      const meta = document.createElement('div');
      meta.style.fontSize = '11.5px';
      meta.textContent = `${item.meaningVi}${item.phonetic ? ` · ${item.phonetic}` : ''}`;

      content.appendChild(strong);
      content.appendChild(meta);
      label.appendChild(checkbox);
      label.appendChild(content);
      listEl.appendChild(label);
    });

    bodyEl.innerHTML = '';
    bodyEl.appendChild(listEl);
    footerEl.style.display = 'flex';
    importBtn.textContent = `Add ${words.length} words`;

    importBtn.addEventListener('click', async () => {
      const payload = words
        .filter((_, idx) => selected.has(idx))
        .map((w) => ({
          word: w.word,
          meaningVi: w.meaningVi,
          type: normalizeWordType(w.type),
          phonetic: w.phonetic,
          example: w.example,
        }));

      importBtn.disabled = true;
      importBtn.textContent = 'Importing...';
      const importRes = (await chrome.runtime.sendMessage({
        type: 'IMPORT_WORDS',
        words: payload,
      })) as { ok?: boolean; data?: { imported?: number }; error?: string };

      if (importRes?.ok) {
        statusEl.className = 'ln-status ok';
        statusEl.textContent = `Imported ${importRes.data?.imported ?? 0} new words to LexiNote!`;
        window.setTimeout(clearWidget, 1500);
      } else {
        statusEl.className = 'ln-status err';
        statusEl.textContent = importRes?.error || 'Import failed.';
        importBtn.disabled = false;
      }
    });
  } catch {
    bodyEl.textContent = 'Failed to extract vocabulary. Please check your LexiNote login in the extension popup.';
  }
}

function showFloatingTrigger(
  selectedText: string,
  contextSentence: string,
  kind: 'word' | 'passage',
  rect: DOMRect,
): void {
  const root = ensureShadowContainer();
  clearWidget();

  const pos = clampPosition(rect.left, rect.bottom + 6, 150, 34);
  const pill = document.createElement('button');
  pill.type = 'button';
  pill.className = 'ln-pill';
  pill.style.left = `${pos.left}px`;
  pill.style.top = `${pos.top}px`;
  pill.textContent = kind === 'passage' ? '✨ AI Extract' : '✨ Save to LexiNote';

  pill.addEventListener('mousedown', (event) => {
    event.preventDefault();
    event.stopPropagation();
  });
  pill.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (kind === 'passage') {
      void openExtractCard(selectedText, rect);
    } else {
      void openSaveCard(selectedText, contextSentence, rect);
    }
  });

  root.appendChild(pill);
}

// Listen for text selection mouseup
document.addEventListener('mouseup', (event) => {
  const host = document.getElementById(HOST_ID);
  if (host && event.composedPath().includes(host)) return;

  window.setTimeout(() => {
    if (!quickWidgetEnabled) return;
    const { text, context, rect } = getActiveSelectionInfo();
    const kind = classifySelection(text);
    if (kind === 'invalid' || !rect || (rect.width === 0 && rect.height === 0)) {
      return;
    }
    showFloatingTrigger(text, context, kind, rect);
  }, 10);
});

document.addEventListener('mousedown', (event) => {
  const host = document.getElementById(HOST_ID);
  if (host && event.composedPath().includes(host)) return;
  clearWidget();
});

// Listen for Context Menu or Alt+L keyboard shortcut from Background Service Worker
chrome.runtime.onMessage.addListener((rawMessage) => {
  const msg = rawMessage as {
    type?: string;
    mode?: 'save' | 'extract' | 'auto';
    selectionText?: string;
  } | null;
  if (msg?.type !== 'LEXINOTE_OPEN_WIDGET') return;

  const current = getActiveSelectionInfo();
  const text = (msg.selectionText || current.text || '').trim();
  if (!text) return;

  const kind = classifySelection(text);
  if (msg.mode === 'extract' || (msg.mode === 'auto' && kind === 'passage')) {
    void openExtractCard(text, current.rect);
  } else {
    void openSaveCard(text, current.context || text, current.rect);
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local') return;
  if (STORAGE_KEYS.SETTINGS in changes || STORAGE_KEYS.SAVED_WORDS in changes) {
    void refreshPreferences(true);
  }
});

void refreshPreferences(true);
