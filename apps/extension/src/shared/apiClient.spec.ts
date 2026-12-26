import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  aiExtractRequest,
  aiLookupRequest,
  authedRequest,
  lookupFreeDictionary,
} from './apiClient';
import type { ExtensionAuthState } from './types';

describe('extension apiClient', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const auth: ExtensionAuthState = {
    token: 'expired-token',
    refreshToken: 'valid-refresh',
    user: { id: 1, email: 'test@lexinote.app', fullName: 'Tester' },
  };

  it('refreshes tokens automatically on 401 and retries original request', async () => {
    const onRefreshed = vi.fn().mockResolvedValue(undefined);
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ message: 'Unauthorized' }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          token: 'fresh-token',
          refreshToken: 'fresh-refresh',
          user: auth.user,
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [{ id: 10 }],
      } as Response);

    const data = await authedRequest<Array<{ id: number }>>(
      'http://localhost:1337/api/v1/client',
      auth,
      '/reviews/due',
      { method: 'GET' },
      onRefreshed,
    );

    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(onRefreshed).toHaveBeenCalledWith(
      expect.objectContaining({ token: 'fresh-token', refreshToken: 'fresh-refresh' }),
    );
    expect(data).toEqual([{ id: 10 }]);
  });

  it('sends BYOK X-AI-Api-Key header, provider, and model on aiExtractRequest', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        success: true,
        source: 'groq',
        provider: 'groq',
        keySource: 'user',
        model: 'llama-3.3-70b-versatile',
        words: [],
      }),
    } as Response);

    const res = await aiExtractRequest(
      'http://localhost:1337/api/v1/client',
      { ...auth, token: 'live-token' },
      {
        text: 'Resilience helps learners recover quickly from setbacks.',
        maxWords: 5,
        aiProvider: 'groq',
        aiApiKey: 'gsk_ExtGroqKey123456789012345678',
        aiModel: 'llama-3.3-70b-versatile',
      },
    );

    expect(res.source).toBe('groq');
    const [, init] = fetchSpy.mock.calls[0];
    const headers = init?.headers as Headers;
    expect(headers.get('X-AI-Api-Key')).toBe('gsk_ExtGroqKey123456789012345678');
    expect(headers.get('Authorization')).toBe('Bearer live-token');
    expect(JSON.parse(String(init?.body))).toEqual({
      text: 'Resilience helps learners recover quickly from setbacks.',
      maxWords: 5,
      provider: 'groq',
      model: 'llama-3.3-70b-versatile',
    });
  });

  it('parses Free Dictionary API and EN->VI translation gracefully and falls back on errors', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('dictionaryapi.dev')) {
        return {
          ok: true,
          json: async () => [
            {
              word: 'resilience',
              phonetic: '/rɪˈzɪl.jəns/',
              phonetics: [{ audio: 'https://audio.example/resilience.mp3' }],
              meanings: [
                {
                  partOfSpeech: 'noun',
                  definitions: [
                    { definition: 'The capacity to recover quickly from difficulties.' },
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

    const result = await lookupFreeDictionary('resilience');
    expect(result.phonetic).toBe('/rɪˈzɪl.jəns/');
    expect(result.type).toBe('noun');
    expect(result.audioUrl).toBe('https://audio.example/resilience.mp3');
    expect(result.definitionEn).toContain('capacity to recover');
    expect(result.meaningViSuggestion).toBe('khả năng phục hồi');

    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network'));
    const fallback = await lookupFreeDictionary('unknownword');
    expect(fallback.word).toBe('unknownword');
    expect(fallback.type).toBe('other');
    expect(fallback.meaningViSuggestion).toBe('');
  });

  it('sends BYOK X-AI-Api-Key and contextSentence on aiLookupRequest', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        ok: true,
        source: 'groq',
        keySource: 'user',
        entry: {
          word: 'serendipity',
          meaningVi: 'sự tình cờ may mắn',
          type: 'noun',
          phonetic: '/ˌser.ənˈdɪp.ə.ti/',
          example: 'It was pure serendipity.',
          definitionEn: 'Happy chance.',
          synonyms: ['luck'],
          antonyms: [],
        },
      }),
    } as Response);

    const res = await aiLookupRequest(
      'http://localhost:1337/api/v1/client',
      { ...auth, token: 'live-token' },
      {
        word: 'serendipity',
        contextSentence: 'It was pure serendipity.',
        aiProvider: 'groq',
        aiApiKey: 'gsk_ExtLookupKey12345678901234',
        aiModel: 'llama-3.3-70b-versatile',
      },
    );

    expect(res.ok).toBe(true);
    expect(res.entry?.meaningVi).toBe('sự tình cờ may mắn');
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('http://localhost:1337/api/v1/client/words/ai-lookup');
    const headers = init?.headers as Headers;
    expect(headers.get('X-AI-Api-Key')).toBe('gsk_ExtLookupKey12345678901234');
    expect(JSON.parse(String(init?.body))).toEqual({
      word: 'serendipity',
      contextSentence: 'It was pure serendipity.',
      provider: 'groq',
      model: 'llama-3.3-70b-versatile',
    });
  });
});
