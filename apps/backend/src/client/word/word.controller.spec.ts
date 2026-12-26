import { Test, TestingModule } from '@nestjs/testing';
import { WordController } from './word.controller';
import { WordService } from './word.service';

describe('WordController', () => {
  let controller: WordController;
  const wordServiceMock = {
    create: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    destroy: jest.fn(),
    destroyBulk: jest.fn(),
    importBulk: jest.fn(),
    extractVocabulary: jest.fn(),
    testAiConnection: jest.fn(),
    lookupWordWithAi: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [WordController],
      providers: [
        {
          provide: WordService,
          useValue: wordServiceMock,
        },
      ],
    }).compile();

    controller = module.get<WordController>(WordController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('forwards X-AI-Api-Key header, provider, and model to wordService.extractVocabulary', async () => {
    wordServiceMock.extractVocabulary.mockResolvedValue({
      success: true,
      source: 'groq',
      provider: 'groq',
      keySource: 'user',
      model: 'llama-3.3-70b-versatile',
      words: [],
    });

    const result = await controller.aiExtract(
      {
        text: 'Resilience helps learners recover from difficult challenges.',
        maxWords: 5,
        provider: 'groq',
        model: 'llama-3.3-70b-versatile',
      },
      'gsk_UserGroqKey123456789012345',
      'AIzaSyLegacyIgnoredKey1234567890',
    );

    expect(wordServiceMock.extractVocabulary).toHaveBeenCalledWith(
      'Resilience helps learners recover from difficult challenges.',
      5,
      {
        provider: 'groq',
        apiKey: 'gsk_UserGroqKey123456789012345',
        model: 'llama-3.3-70b-versatile',
      },
    );
    expect(result.source).toBe('groq');
    expect(result.keySource).toBe('user');
  });

  it('remains backward-compatible with legacy X-Gemini-Api-Key header', async () => {
    wordServiceMock.extractVocabulary.mockResolvedValue({
      success: true,
      source: 'gemini',
      provider: 'gemini',
      keySource: 'user',
      model: 'gemini-2.5-flash-lite',
      words: [],
    });

    const result = await controller.aiExtract(
      {
        text: 'Resilience helps learners recover from difficult challenges.',
        maxWords: 5,
        model: 'gemini-2.5-flash-lite',
      },
      undefined,
      'AIzaSyUserProvidedKey1234567890',
    );

    expect(wordServiceMock.extractVocabulary).toHaveBeenCalledWith(
      'Resilience helps learners recover from difficult challenges.',
      5,
      {
        provider: undefined,
        apiKey: 'AIzaSyUserProvidedKey1234567890',
        model: 'gemini-2.5-flash-lite',
      },
    );
    expect(result.source).toBe('gemini');
    expect(result.keySource).toBe('user');
  });

  it('forwards X-AI-Api-Key header to wordService.testAiConnection', async () => {
    wordServiceMock.testAiConnection.mockResolvedValue({
      ok: true,
      provider: 'groq',
      model: 'llama-3.3-70b-versatile',
      latencyMs: 120,
    });

    const result = await controller.testAiKey(
      { provider: 'groq', model: 'llama-3.3-70b-versatile' },
      'gsk_TestKey123456789012345',
      undefined,
    );

    expect(wordServiceMock.testAiConnection).toHaveBeenCalledWith({
      provider: 'groq',
      apiKey: 'gsk_TestKey123456789012345',
      model: 'llama-3.3-70b-versatile',
    });
    expect(result.ok).toBe(true);
  });

  it('forwards X-AI-Api-Key header and contextSentence to wordService.lookupWordWithAi', async () => {
    wordServiceMock.lookupWordWithAi.mockResolvedValue({
      ok: true,
      source: 'groq',
      keySource: 'user',
      model: 'llama-3.3-70b-versatile',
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
    });

    const result = await controller.aiLookup(
      {
        word: 'serendipity',
        contextSentence: 'It was pure serendipity.',
        provider: 'groq',
        model: 'llama-3.3-70b-versatile',
      },
      'gsk_LookupCtrlKey1234567890',
      undefined,
    );

    expect(wordServiceMock.lookupWordWithAi).toHaveBeenCalledWith(
      'serendipity',
      {
        contextSentence: 'It was pure serendipity.',
        provider: 'groq',
        apiKey: 'gsk_LookupCtrlKey1234567890',
        model: 'llama-3.3-70b-versatile',
      },
    );
    expect(result.ok).toBe(true);
  });
});
