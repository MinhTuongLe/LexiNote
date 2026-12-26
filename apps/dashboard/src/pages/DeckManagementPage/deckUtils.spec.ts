import { describe, expect, it } from 'vitest';
import { analyzeDeckWords, formatDeckWords, parseDeckWords } from './deckUtils';

describe('parseDeckWords', () => {
  it('parses pipe-separated deck rows and ignores malformed rows', () => {
    expect(parseDeckWords('hello | xin chào | noun\ninvalid\nrun | chạy | verb')).toEqual([
      { word: 'hello', meaningVi: 'xin chào', type: 'noun' },
      { word: 'run', meaningVi: 'chạy', type: 'verb' },
    ]);
  });

  it('reports malformed line numbers and supports extended columns', () => {
    const analysis = analyzeDeckWords(
      'serendipity | tình cờ | noun | /ˌser.ənˈdɪp.ə.ti/ | Pure serendipity.\nbad line'
    );
    expect(analysis.valid).toEqual([
      {
        word: 'serendipity',
        meaningVi: 'tình cờ',
        type: 'noun',
        phonetic: '/ˌser.ənˈdɪp.ə.ti/',
        example: 'Pure serendipity.',
      },
    ]);
    expect(analysis.invalidLines).toEqual([{ line: 2, content: 'bad line' }]);
    expect(formatDeckWords(analysis.valid)).toBe(
      'serendipity | tình cờ | noun | /ˌser.ənˈdɪp.ə.ti/ | Pure serendipity.'
    );
  });
});
