import type { SavedWordGloss } from '../shared/types';

export const HIGHLIGHT_SPAN_CLASS = 'lexinote-saved-word';
export const HIGHLIGHT_STYLE_ID = 'lexinote-highlighter-style';
export const TOOLTIP_HOST_ID = 'lexinote-highlighter-tooltip-host';

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEXTAREA',
  'INPUT',
  'SELECT',
  'OPTION',
  'CODE',
  'PRE',
  'SVG',
  'MATH',
  'IFRAME',
  'BUTTON',
  'CANVAS',
  'VIDEO',
  'AUDIO',
]);

const HIGHLIGHT_PAGE_CSS = `
.${HIGHLIGHT_SPAN_CLASS} {
  border-bottom: 2px dotted #FF7096;
  background-color: rgba(255, 139, 167, 0.16);
  border-radius: 3px;
  padding: 0 1px;
  cursor: help;
  transition: background-color 0.15s ease;
}
.${HIGHLIGHT_SPAN_CLASS}:hover {
  background-color: rgba(255, 139, 167, 0.34);
}
`;

const TOOLTIP_SHADOW_CSS = `
:host {
  all: initial;
  font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
}
* {
  box-sizing: border-box;
}
.ln-tip {
  position: fixed;
  z-index: 2147483646;
  width: 270px;
  max-width: calc(100vw - 20px);
  background: #FFF9F0;
  color: #33272A;
  border: 2.5px solid #33272A;
  border-radius: 14px;
  box-shadow: 4px 4px 0 #33272A;
  padding: 10px 12px;
  font-size: 12.5px;
  line-height: 1.45;
}
.ln-tip.dark {
  background: #262231;
  color: #F7F2FA;
  border-color: #554C66;
  box-shadow: 4px 4px 0 #120F18;
}
.ln-tip-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}
.ln-tip-word {
  font-weight: 800;
  font-size: 14px;
}
.ln-tip-type {
  font-size: 10.5px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
  background: #FFD3B6;
  color: #33272A;
  text-transform: lowercase;
}
.ln-tip-phonetic {
  font-size: 11.5px;
  opacity: 0.72;
  margin-bottom: 5px;
}
.ln-tip-meaning {
  font-weight: 700;
  margin-bottom: 6px;
}
.ln-tip-example {
  font-size: 11.5px;
  font-style: italic;
  opacity: 0.8;
  margin-bottom: 8px;
  border-left: 2px solid #FF8BA7;
  padding-left: 6px;
}
.ln-tip-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.ln-tip-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: 8px;
  border: 1.5px solid #33272A;
  background: #FFFFFF;
  color: #33272A;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  text-decoration: none;
}
.ln-tip.dark .ln-tip-btn {
  background: #1C1924;
  color: #F7F2FA;
  border-color: #554C66;
}
.ln-tip-btn:hover {
  background: #FFD3B6;
  color: #33272A;
}
`;

export interface HighlightOptions {
  darkTheme?: boolean;
  webAppUrl?: string;
  maxHighlights?: number;
}

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function buildSavedWordRegex(words: SavedWordGloss[]): RegExp | null {
  const uniqueTerms = Array.from(
    new Set(
      words
        .map((w) => w.word.trim())
        .filter((term) => term.length >= 3 && /^[a-zA-Z][a-zA-Z0-9\s'-]*$/.test(term)),
    ),
  ).sort((a, b) => b.length - a.length);

  if (uniqueTerms.length === 0) return null;
  const pattern = uniqueTerms.map(escapeRegex).join('|');
  return new RegExp(`(?<![a-zA-Z])(?:${pattern})(?![a-zA-Z])`, 'gi');
}

let activeWordMap = new Map<string, SavedWordGloss>();
let activeOptions: HighlightOptions = {};
let hideTimer: number | null = null;
let listenersAttached = false;

function ensurePageHighlightStyle(): void {
  if (document.getElementById(HIGHLIGHT_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = HIGHLIGHT_STYLE_ID;
  style.textContent = HIGHLIGHT_PAGE_CSS;
  (document.head || document.documentElement).appendChild(style);
}

function getOrCreateTooltipRoot(): HTMLDivElement {
  let host = document.getElementById(TOOLTIP_HOST_ID);
  if (!host) {
    host = document.createElement('div');
    host.id = TOOLTIP_HOST_ID;
    document.documentElement.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = TOOLTIP_SHADOW_CSS;
    shadow.appendChild(style);
    const box = document.createElement('div');
    box.dataset.role = 'tooltip-container';
    box.addEventListener('mouseenter', () => {
      if (hideTimer !== null) {
        window.clearTimeout(hideTimer);
        hideTimer = null;
      }
    });
    box.addEventListener('mouseleave', () => {
      scheduleHideTooltip();
    });
    shadow.appendChild(box);
    return box;
  }
  return host.shadowRoot?.querySelector('[data-role="tooltip-container"]') as HTMLDivElement;
}

export function hideHighlightTooltip(): void {
  if (hideTimer !== null) {
    window.clearTimeout(hideTimer);
    hideTimer = null;
  }
  const host = document.getElementById(TOOLTIP_HOST_ID);
  const box = host?.shadowRoot?.querySelector('[data-role="tooltip-container"]');
  if (box) box.innerHTML = '';
}

function scheduleHideTooltip(): void {
  if (hideTimer !== null) window.clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => {
    hideHighlightTooltip();
  }, 180);
}

function showTooltipForSpan(span: HTMLElement): void {
  const key = span.dataset.lexinoteWord?.toLowerCase();
  if (!key) return;
  const entry = activeWordMap.get(key);
  if (!entry) return;

  if (hideTimer !== null) {
    window.clearTimeout(hideTimer);
    hideTimer = null;
  }

  const container = getOrCreateTooltipRoot();
  if (!container) return;
  container.innerHTML = '';

  const rect = span.getBoundingClientRect();
  const left = Math.max(10, Math.min(window.innerWidth - 280, rect.left));
  const top =
    rect.bottom + 8 + 160 > window.innerHeight && rect.top > 150
      ? Math.max(10, rect.top - 140)
      : Math.max(10, rect.bottom + 8);

  const tip = document.createElement('div');
  tip.className = `ln-tip ${activeOptions.darkTheme ? 'dark' : ''}`;
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;

  const topRow = document.createElement('div');
  topRow.className = 'ln-tip-top';

  const wordEl = document.createElement('span');
  wordEl.className = 'ln-tip-word';
  wordEl.textContent = entry.word;
  topRow.appendChild(wordEl);

  if (entry.type) {
    const typeEl = document.createElement('span');
    typeEl.className = 'ln-tip-type';
    typeEl.textContent = entry.type;
    topRow.appendChild(typeEl);
  }
  tip.appendChild(topRow);

  if (entry.phonetic) {
    const phoneticEl = document.createElement('div');
    phoneticEl.className = 'ln-tip-phonetic';
    phoneticEl.textContent = entry.phonetic;
    tip.appendChild(phoneticEl);
  }

  const meaningEl = document.createElement('div');
  meaningEl.className = 'ln-tip-meaning';
  meaningEl.textContent = entry.meaningVi;
  tip.appendChild(meaningEl);

  if (entry.example) {
    const exampleEl = document.createElement('div');
    exampleEl.className = 'ln-tip-example';
    exampleEl.textContent = entry.example;
    tip.appendChild(exampleEl);
  }

  const actions = document.createElement('div');
  actions.className = 'ln-tip-actions';

  const speakBtn = document.createElement('button');
  speakBtn.type = 'button';
  speakBtn.className = 'ln-tip-btn';
  speakBtn.textContent = '🔊 Pronounce';
  speakBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(entry.word);
        utter.lang = 'en-US';
        window.speechSynthesis.speak(utter);
      }
    } catch {
      // Ignore speech synthesis errors in restricted environments.
    }
  });
  actions.appendChild(speakBtn);

  const webAppUrl = (activeOptions.webAppUrl || 'https://lexi-note.vercel.app').replace(/\/+$/, '');
  const studyLink = document.createElement('a');
  studyLink.className = 'ln-tip-btn';
  studyLink.href = entry.id
    ? `${webAppUrl}/study?wordId=${encodeURIComponent(String(entry.id))}`
    : `${webAppUrl}/library`;
  studyLink.target = '_blank';
  studyLink.rel = 'noopener noreferrer';
  studyLink.textContent = 'Study ↗';
  actions.appendChild(studyLink);

  tip.appendChild(actions);
  container.appendChild(tip);
}

function handleDocumentMouseOver(event: MouseEvent): void {
  const target = event.target as HTMLElement | null;
  if (!target?.classList?.contains(HIGHLIGHT_SPAN_CLASS)) return;
  showTooltipForSpan(target);
}

function handleDocumentMouseOut(event: MouseEvent): void {
  const target = event.target as HTMLElement | null;
  if (!target?.classList?.contains(HIGHLIGHT_SPAN_CLASS)) return;
  scheduleHideTooltip();
}

function attachDelegatedListeners(): void {
  if (listenersAttached) return;
  listenersAttached = true;
  document.addEventListener('mouseover', handleDocumentMouseOver);
  document.addEventListener('mouseout', handleDocumentMouseOut);
}

function shouldSkipElement(el: Element | null): boolean {
  let current: Element | null = el;
  while (current && current !== document.body) {
    if (SKIP_TAGS.has(current.tagName)) return true;
    if (current.id === 'lexinote-extension-shadow-host' || current.id === TOOLTIP_HOST_ID) {
      return true;
    }
    if (current.classList.contains(HIGHLIGHT_SPAN_CLASS)) return true;
    if (current instanceof HTMLElement && current.isContentEditable) return true;
    if (current.getAttribute('contenteditable') === 'true') return true;
    current = current.parentElement;
  }
  return false;
}

export function clearSavedWordHighlights(): void {
  hideHighlightTooltip();
  const spans = Array.from(document.querySelectorAll(`span.${HIGHLIGHT_SPAN_CLASS}`));
  const parents = new Set<Node>();
  for (const span of spans) {
    const parent = span.parentNode;
    if (!parent) continue;
    parent.replaceChild(document.createTextNode(span.textContent || ''), span);
    parents.add(parent);
  }
  parents.forEach((parent) => parent.normalize());

  document.getElementById(HIGHLIGHT_STYLE_ID)?.remove();
  document.getElementById(TOOLTIP_HOST_ID)?.remove();
  activeWordMap.clear();
}

export function highlightSavedWordsInDocument(
  words: SavedWordGloss[],
  options: HighlightOptions = {},
): number {
  clearSavedWordHighlights();
  if (!document.body || words.length === 0) return 0;

  const regex = buildSavedWordRegex(words);
  if (!regex) return 0;

  activeWordMap = new Map();
  for (const item of words) {
    const key = item.word.trim().toLowerCase();
    if (key.length >= 3) {
      activeWordMap.set(key, item);
    }
  }
  activeOptions = options;
  const maxHighlights = options.maxHighlights ?? 200;

  ensurePageHighlightStyle();
  attachDelegatedListeners();

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  let node = walker.nextNode();
  while (node) {
    const textNode = node as Text;
    if (
      textNode.nodeValue &&
      textNode.nodeValue.trim().length >= 3 &&
      !shouldSkipElement(textNode.parentElement)
    ) {
      textNodes.push(textNode);
    }
    node = walker.nextNode();
  }

  let totalHighlighted = 0;
  for (const textNode of textNodes) {
    if (totalHighlighted >= maxHighlights) break;
    const text = textNode.nodeValue || '';
    regex.lastIndex = 0;

    let match = regex.exec(text);
    if (!match) continue;

    const fragment = document.createDocumentFragment();
    let lastIndex = 0;

    while (match && totalHighlighted < maxHighlights) {
      const matchText = match[0];
      const matchStart = match.index;
      if (matchStart > lastIndex) {
        fragment.appendChild(document.createTextNode(text.slice(lastIndex, matchStart)));
      }

      const span = document.createElement('span');
      span.className = HIGHLIGHT_SPAN_CLASS;
      span.dataset.lexinoteWord = matchText.toLowerCase();
      span.textContent = matchText;
      fragment.appendChild(span);

      totalHighlighted += 1;
      lastIndex = matchStart + matchText.length;
      match = regex.exec(text);
    }

    if (lastIndex < text.length) {
      fragment.appendChild(document.createTextNode(text.slice(lastIndex)));
    }

    textNode.parentNode?.replaceChild(fragment, textNode);
  }

  return totalHighlighted;
}
