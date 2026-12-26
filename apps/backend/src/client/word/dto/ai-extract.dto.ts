import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  Validate,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

export const ALLOWED_AI_PROVIDERS = [
  'gemini',
  'openai',
  'groq',
  'openrouter',
] as const;

export type AiProvider = (typeof ALLOWED_AI_PROVIDERS)[number];

export const ALLOWED_GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
] as const;

export const ALLOWED_OPENAI_MODELS = [
  'gpt-4o-mini',
  'gpt-4.1-mini',
  'gpt-4.1-nano',
] as const;

export const ALLOWED_GROQ_MODELS = [
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'qwen/qwen3-32b',
] as const;

export const ALLOWED_OPENROUTER_MODELS = [
  'openrouter/free',
  'meta-llama/llama-3.3-70b-instruct:free',
  'google/gemini-2.0-flash-exp:free',
  'openai/gpt-4o-mini',
] as const;

export type AllowedGeminiModel = (typeof ALLOWED_GEMINI_MODELS)[number];

export const ALLOWED_MODELS_BY_PROVIDER: Record<AiProvider, readonly string[]> =
  {
    gemini: ALLOWED_GEMINI_MODELS,
    openai: ALLOWED_OPENAI_MODELS,
    groq: ALLOWED_GROQ_MODELS,
    openrouter: ALLOWED_OPENROUTER_MODELS,
  };

export const DEFAULT_MODEL_BY_PROVIDER: Record<AiProvider, string> = {
  gemini: 'gemini-2.5-flash',
  openai: 'gpt-4o-mini',
  groq: 'llama-3.3-70b-versatile',
  openrouter: 'openrouter/free',
};

export const ALL_ALLOWED_AI_MODELS = [
  ...ALLOWED_GEMINI_MODELS,
  ...ALLOWED_OPENAI_MODELS,
  ...ALLOWED_GROQ_MODELS,
  ...ALLOWED_OPENROUTER_MODELS,
] as const;

export type AllowedAiModel = (typeof ALL_ALLOWED_AI_MODELS)[number];

@ValidatorConstraint({ name: 'isModelMatchingProvider', async: false })
export class IsModelMatchingProviderConstraint implements ValidatorConstraintInterface {
  validate(model: unknown, args: ValidationArguments): boolean {
    if (model === undefined || model === null || model === '') return true;
    if (typeof model !== 'string') return false;
    const obj = args.object as { provider?: AiProvider };
    const provider: AiProvider =
      obj?.provider && ALLOWED_AI_PROVIDERS.includes(obj.provider)
        ? obj.provider
        : 'gemini';
    return ALLOWED_MODELS_BY_PROVIDER[provider].includes(model);
  }

  defaultMessage(args: ValidationArguments): string {
    const obj = args.object as { provider?: AiProvider };
    const provider: AiProvider =
      obj?.provider && ALLOWED_AI_PROVIDERS.includes(obj.provider)
        ? obj.provider
        : 'gemini';
    return `model must be one of the supported models for provider "${provider}"`;
  }
}

export class AiExtractDto {
  @IsString()
  @MinLength(20)
  @MaxLength(10000)
  text!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  maxWords = 10;

  @IsOptional()
  @IsString()
  @IsIn(ALLOWED_AI_PROVIDERS)
  provider?: AiProvider;

  @IsOptional()
  @IsString()
  @IsIn(ALL_ALLOWED_AI_MODELS)
  @Validate(IsModelMatchingProviderConstraint)
  model?: AllowedAiModel;
}

export class TestAiKeyDto {
  @IsOptional()
  @IsString()
  @IsIn(ALLOWED_AI_PROVIDERS)
  provider?: AiProvider;

  @IsOptional()
  @IsString()
  @IsIn(ALL_ALLOWED_AI_MODELS)
  @Validate(IsModelMatchingProviderConstraint)
  model?: AllowedAiModel;
}

export class AiLookupDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  word!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  contextSentence?: string;

  @IsOptional()
  @IsString()
  @IsIn(ALLOWED_AI_PROVIDERS)
  provider?: AiProvider;

  @IsOptional()
  @IsString()
  @IsIn(ALL_ALLOWED_AI_MODELS)
  @Validate(IsModelMatchingProviderConstraint)
  model?: AllowedAiModel;
}
