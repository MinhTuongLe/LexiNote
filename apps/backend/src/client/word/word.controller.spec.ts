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

  it('forwards X-Gemini-Api-Key header and model to wordService.extractVocabulary', async () => {
    wordServiceMock.extractVocabulary.mockResolvedValue({
      success: true,
      source: 'gemini',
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
      'AIzaSyUserProvidedKey1234567890',
    );

    expect(wordServiceMock.extractVocabulary).toHaveBeenCalledWith(
      'Resilience helps learners recover from difficult challenges.',
      5,
      {
        apiKey: 'AIzaSyUserProvidedKey1234567890',
        model: 'gemini-2.5-flash-lite',
      },
    );
    expect(result.source).toBe('gemini');
    expect(result.keySource).toBe('user');
  });
});
