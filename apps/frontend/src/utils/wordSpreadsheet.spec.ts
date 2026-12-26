import { describe, it, expect } from 'vitest';
import writeXlsxFile from 'write-excel-file/browser';
import {
  buildLibraryExportRows,
  parsePastedWords,
  parseRowsMatrix,
  parseXlsxBuffer,
} from './wordSpreadsheet';
import type { Word } from '../types';

describe('wordSpreadsheet', () => {
  it('round-trips words through write-excel-file and read-excel-file (.xlsx)', async () => {
    const words: Word[] = [
      {
        id: 1,
        word: 'resilience',
        meaningVi: 'sự kiên cường',
        type: 'noun',
        phonetic: '/rɪˈzɪl.jəns/',
        audioUrl: 'https://example.com/resilience.mp3',
        example: 'She showed remarkable resilience.',
        createdAt: 1700000000000,
        relations: [
          { id: 1, type: 'synonym', value: 'grit', word: 1 },
          { id: 2, type: 'antonym', value: 'fragility', word: 1 },
        ],
      },
      {
        id: 2,
        word: 'mitigate',
        meaningVi: 'giảm nhẹ',
        type: 'verb',
        example: 'Steps to mitigate risk.',
        createdAt: 1700000001000,
      },
    ];

    const rows = buildLibraryExportRows(words);
    const buffer = await writeXlsxFile(rows, { sheet: 'MyWords' }).toArrayBuffer();
    const parsed = await parseXlsxBuffer(buffer);

    expect(parsed).toEqual([
      {
        word: 'resilience',
        meaningVi: 'sự kiên cường',
        type: 'noun',
        phonetic: '/rɪˈzɪl.jəns/',
        audioUrl: 'https://example.com/resilience.mp3',
        example: 'She showed remarkable resilience.',
      },
      {
        word: 'mitigate',
        meaningVi: 'giảm nhẹ',
        type: 'verb',
        phonetic: '',
        audioUrl: '',
        example: 'Steps to mitigate risk.',
      },
    ]);
  });

  it('parses headerless sheet matrices with default column order', () => {
    const parsed = parseRowsMatrix([
      ['ephemeral', 'phù du', 'adj', 'Fame is ephemeral.'],
      ['', 'thiếu từ', 'noun', ''],
    ]);

    expect(parsed).toEqual([
      {
        word: 'ephemeral',
        meaningVi: 'phù du',
        type: 'adj',
        phonetic: '',
        audioUrl: '',
        example: 'Fame is ephemeral.',
      },
    ]);
  });

  it('parses Quizlet TSV exports and supports swapping term/definition order', () => {
    const quizletExport = 'ubiquitous\tphổ biến khắp nơi\ncandid\tthẳng thắn';
    expect(parsePastedWords(quizletExport)).toEqual([
      { word: 'ubiquitous', meaningVi: 'phổ biến khắp nơi', type: 'other', example: '', phonetic: '', audioUrl: '' },
      { word: 'candid', meaningVi: 'thẳng thắn', type: 'other', example: '', phonetic: '', audioUrl: '' },
    ]);

    const swapped = parsePastedWords('thẳng thắn\tcandid', {
      termSeparator: 'tab',
      swapOrder: true,
    });
    expect(swapped[0]).toMatchObject({ word: 'candid', meaningVi: 'thẳng thắn' });
  });

  it('parses Anki text exports with metadata comments and basic HTML tags', () => {
    const ankiText = [
      '#separator:tab',
      '#html:true',
      '#notetype:Basic',
      '<b>eloquent</b>\thùng biện<br>lưu loát\tadj\tAn <i>eloquent</i> speech.',
      'pragmatic\tthực tế &amp; hiệu quả\tadj\tA pragmatic approach.',
    ].join('\n');

    const parsed = parsePastedWords(ankiText);
    expect(parsed).toEqual([
      {
        word: 'eloquent',
        meaningVi: 'hùng biện lưu loát',
        type: 'adj',
        example: 'An eloquent speech.',
        phonetic: '',
        audioUrl: '',
      },
      {
        word: 'pragmatic',
        meaningVi: 'thực tế & hiệu quả',
        type: 'adj',
        example: 'A pragmatic approach.',
        phonetic: '',
        audioUrl: '',
      },
    ]);
  });

  it('supports custom dash and blank-line separators', () => {
    const text = 'serendipity - sự tình cờ may mắn\n\ntenacious - kiên trì';
    const parsed = parsePastedWords(text, {
      termSeparator: 'dash',
      cardSeparator: 'blank_line',
    });

    expect(parsed.map((w) => [w.word, w.meaningVi])).toEqual([
      ['serendipity', 'sự tình cờ may mắn'],
      ['tenacious', 'kiên trì'],
    ]);
  });
});
