import { describe, expect, it } from 'vitest';
import {
  classifySelection,
  extractContextSentence,
  normalizeWordType,
} from './textUtils';

describe('extension textUtils', () => {
  it('classifies short words/phrases, longer passages, and invalid selections', () => {
    expect(classifySelection('')).toBe('invalid');
    expect(classifySelection('a')).toBe('invalid');
    expect(classifySelection('12345')).toBe('invalid');
    expect(classifySelection('resilience')).toBe('word');
    expect(classifySelection('give up')).toBe('word');
    expect(classifySelection('take into account')).toBe('word');
    expect(
      classifySelection(
        'Resilience helps learners recover quickly from setbacks and maintain steady habits.',
      ),
    ).toBe('passage');
  });

  it('extracts the surrounding sentence containing the selected word', () => {
    const paragraph =
      'Daily reading builds intuition. Resilience helps learners withstand setbacks! Consistency wins.';
    expect(extractContextSentence(paragraph, 'Resilience')).toBe(
      'Resilience helps learners withstand setbacks!',
    );
    expect(extractContextSentence('Single line with eloquent speech', 'eloquent')).toBe(
      'Single line with eloquent speech',
    );
  });

  it('normalizes dictionary part-of-speech labels to canonical LexiNote types', () => {
    expect(normalizeWordType('Noun')).toBe('noun');
    expect(normalizeWordType('adjective')).toBe('adj');
    expect(normalizeWordType('Adverb')).toBe('adv');
    expect(normalizeWordType('phrasal verb')).toBe('phrasal_verb');
    expect(normalizeWordType('unknown-pos')).toBe('other');
  });
});
