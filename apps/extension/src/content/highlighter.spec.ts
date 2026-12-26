import { describe, expect, it, beforeEach } from 'vitest';
import {
  HIGHLIGHT_SPAN_CLASS,
  TOOLTIP_HOST_ID,
  buildSavedWordRegex,
  clearSavedWordHighlights,
  highlightSavedWordsInDocument,
} from './highlighter';
import type { SavedWordGloss } from '../shared/types';

const SAMPLE_WORDS: SavedWordGloss[] = [
  {
    id: 10,
    word: 'resilience',
    meaningVi: 'sự kiên cường',
    phonetic: '/rɪˈzɪl.jəns/',
    type: 'noun',
    example: 'She showed remarkable resilience.',
  },
  {
    id: 11,
    word: 'break down',
    meaningVi: 'phân tích, hỏng hóc',
    type: 'phrasal_verb',
  },
  {
    id: 12,
    word: 'to',
    meaningVi: 'quá ngắn nên bỏ qua',
  },
];

describe('saved-word highlighter', () => {
  beforeEach(() => {
    clearSavedWordHighlights();
    document.body.innerHTML = '';
  });

  it('matches whole words and phrases while skipping short words (<3 chars) and partial matches', () => {
    const regex = buildSavedWordRegex(SAMPLE_WORDS);
    expect(regex).not.toBeNull();
    const matches = 'Resilience helps to break down superresilience barriers.'.match(regex!);
    expect(matches).toEqual(['Resilience', 'break down']);
  });

  it('highlights text nodes safely while skipping code, input, script, and contenteditable elements', () => {
    document.body.innerHTML = `
      <article>
        <p id="para">Great resilience helps teams break down hard tasks.</p>
        <code id="code-block">const resilience = true;</code>
        <input id="input-el" value="resilience" />
        <div id="editable" contenteditable="true">resilience inside editor</div>
      </article>
    `;

    const count = highlightSavedWordsInDocument(SAMPLE_WORDS, {
      darkTheme: false,
      webAppUrl: 'http://localhost:5173',
    });

    expect(count).toBe(2);
    const spans = document.querySelectorAll(`span.${HIGHLIGHT_SPAN_CLASS}`);
    expect(spans).toHaveLength(2);
    expect(spans[0].textContent).toBe('resilience');
    expect(spans[1].textContent).toBe('break down');
    expect(document.querySelector('#code-block')?.querySelector(`.${HIGHLIGHT_SPAN_CLASS}`)).toBeNull();
    expect(document.querySelector('#editable')?.querySelector(`.${HIGHLIGHT_SPAN_CLASS}`)).toBeNull();
  });

  it('shows a Shadow DOM tooltip with meaning and IPA on hover and cleanly restores DOM on clear', () => {
    document.body.innerHTML = `<p id="para">Her resilience inspired everyone.</p>`;
    highlightSavedWordsInDocument(SAMPLE_WORDS, {
      darkTheme: true,
      webAppUrl: 'https://lexi-note.vercel.app',
    });

    const span = document.querySelector(`span.${HIGHLIGHT_SPAN_CLASS}`) as HTMLElement;
    expect(span).not.toBeNull();

    span.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));

    const tooltipHost = document.getElementById(TOOLTIP_HOST_ID);
    expect(tooltipHost).not.toBeNull();
    const shadowText = tooltipHost?.shadowRoot?.textContent || '';
    expect(shadowText).toContain('resilience');
    expect(shadowText).toContain('sự kiên cường');
    expect(shadowText).toContain('/rɪˈzɪl.jəns/');

    const studyLink = tooltipHost?.shadowRoot?.querySelector('a') as HTMLAnchorElement | null;
    expect(studyLink?.href).toBe('https://lexi-note.vercel.app/study?wordId=10');

    clearSavedWordHighlights();
    expect(document.querySelectorAll(`span.${HIGHLIGHT_SPAN_CLASS}`)).toHaveLength(0);
    expect(document.getElementById(TOOLTIP_HOST_ID)).toBeNull();
    expect(document.getElementById('para')?.textContent).toBe('Her resilience inspired everyone.');
  });
});
