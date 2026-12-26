import { describe, expect, it, vi, afterEach } from 'vitest';
import { lookupWordMetadata, translateEnToViFree } from './wordLookup';

describe('wordLookup utilities', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('extracts phonetic, audioUrl, type, example, synonyms, antonyms, and Vietnamese meaning', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('dictionaryapi.dev')) {
        return {
          ok: true,
          json: async () => [
            {
              word: 'resilience',
              phonetic: '/rɪˈzɪl.jəns/',
              phonetics: [
                { text: '/rɪˈzɪl.jəns/', audio: '' },
                { audio: 'https://api.dictionaryapi.dev/media/pronunciations/en/resilience-us.mp3' },
              ],
              meanings: [
                {
                  partOfSpeech: 'noun',
                  synonyms: ['toughness', 'flexibility', 'Toughness'],
                  antonyms: ['fragility'],
                  definitions: [
                    {
                      definition: 'The capacity to recover quickly from difficulties.',
                      example: 'Resilience helps learners overcome setbacks.',
                      synonyms: ['grit'],
                    },
                  ],
                },
              ],
            },
          ],
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({
          responseStatus: 200,
          responseData: { translatedText: 'khả năng phục hồi' },
        }),
      } as Response;
    });

    const result = await lookupWordMetadata('resilience');
    expect(result.found).toBe(true);
    expect(result.phonetic).toBe('/rɪˈzɪl.jəns/');
    expect(result.audioUrl).toBe('https://api.dictionaryapi.dev/media/pronunciations/en/resilience-us.mp3');
    expect(result.type).toBe('noun');
    expect(result.meaningVi).toBe('khả năng phục hồi');
    expect(result.example).toBe('Resilience helps learners overcome setbacks.');
    expect(result.synonyms).toEqual(['toughness', 'flexibility', 'grit']);
    expect(result.antonyms).toEqual(['fragility']);
    expect(result.definitionEn).toContain('capacity to recover');
  });

  it('ignores MyMemory warning strings and handles network failures gracefully', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        responseStatus: 200,
        responseData: { translatedText: 'MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS' },
      }),
    } as Response);
    expect(await translateEnToViFree('resilience')).toBe('');

    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    const fallback = await lookupWordMetadata('unknownwordxyz');
    expect(fallback.found).toBe(false);
    expect(fallback.meaningVi).toBe('');
    expect(fallback.synonyms).toEqual([]);
  });
});
