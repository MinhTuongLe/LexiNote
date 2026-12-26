import React, { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Volume2, Wand2 } from 'lucide-react';
import { WORD_TYPES } from '../constants/wordTypes';
import { useAiLookupWordMutation, useGetSettingsQuery } from '../store/apiSlice';
import {
  getAiProviderBadgeLabel,
  getStoredAiApiKey,
  getStoredAiModel,
  getStoredAiProvider,
} from '../utils/aiSettings';
import { lookupWordMetadata } from '../utils/wordLookup';
import Button from './Button';
import CuteSelect from './CuteSelect';
import type { CreateWordDTO, CustomWordType, WordRelation } from '../types';
import './WordForm.css';

interface WordFormProps {
  onSubmit: (data: CreateWordDTO) => void | Promise<void>;
  onCancel: () => void;
  initialData?: CreateWordDTO & { relations?: WordRelation[] };
  isLoading?: boolean;
  customWordTypes?: CustomWordType[];
}

interface AutoFillSnapshot {
  meaningVi: string;
  phonetic: string;
  audioUrl: string;
  example: string;
  synonymsText: string;
  antonymsText: string;
}

const WordForm: React.FC<WordFormProps> = ({
  onSubmit,
  onCancel,
  initialData,
  isLoading = false,
  customWordTypes,
}) => {
  const { data: settingsData } = useGetSettingsQuery(undefined, { skip: Boolean(customWordTypes) });
  const [aiLookupWord] = useAiLookupWordMutation();
  const { t } = useTranslation();
  const idPrefix = useId();
  const wordInputId = `${idPrefix}-word`;
  const meaningInputId = `${idPrefix}-meaning`;
  const phoneticInputId = `${idPrefix}-phonetic`;
  const audioUrlInputId = `${idPrefix}-audio-url`;
  const synonymsInputId = `${idPrefix}-synonyms`;
  const antonymsInputId = `${idPrefix}-antonyms`;
  const exampleInputId = `${idPrefix}-example`;
  const [formData, setFormData] = useState<CreateWordDTO>(initialData || {
    word: '',
    meaningVi: '',
    example: '',
    type: 'noun'
  });
  const relationSynonyms = initialData?.relations?.filter((relation) => relation.type === 'synonym').map((relation) => relation.value) || [];
  const relationAntonyms = initialData?.relations?.filter((relation) => relation.type === 'antonym').map((relation) => relation.value) || [];
  const [synonymsText, setSynonymsText] = useState(initialData?.synonyms?.join(', ') || relationSynonyms.join(', '));
  const [antonymsText, setAntonymsText] = useState(initialData?.antonyms?.join(', ') || relationAntonyms.join(', '));
  const [validationError, setValidationError] = useState('');
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  const [autoFillNotice, setAutoFillNotice] = useState<{ kind: 'ok' | 'info'; text: string } | null>(null);
  const lastAutoFillRef = useRef<AutoFillSnapshot | null>(null);

  const resolvedCustomTypes = customWordTypes ?? settingsData?.wordTypes?.custom ?? [];

  const wordTypeOptions = [
    ...WORD_TYPES.map(type => ({
      value: type.value,
      label: t(`library.word_types.${type.value}`)
    })),
    ...resolvedCustomTypes.map((type: CustomWordType) => ({
      value: type.value,
      label: type.label
    }))
  ];

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleAutoFill = async () => {
    const targetWord = formData.word.trim();
    if (!targetWord || isLoading || isAutoFilling) return;

    setIsAutoFilling(true);
    setAutoFillNotice(null);
    setValidationError('');

    try {
      const activeProvider = getStoredAiProvider();
      const activeApiKey = getStoredAiApiKey(activeProvider);
      const activeModel = getStoredAiModel(activeProvider);

      const [lookup, aiRes] = await Promise.all([
        lookupWordMetadata(targetWord),
        activeApiKey
          ? aiLookupWord({
              word: targetWord,
              provider: activeProvider,
              apiKey: activeApiKey,
              model: activeModel,
            })
              .unwrap()
              .catch(() => null)
          : Promise.resolve(null),
      ]);

      const aiEntry = aiRes?.ok && aiRes.entry ? aiRes.entry : null;
      const mergedMeaningVi = aiEntry?.meaningVi || lookup.meaningVi;
      const mergedPhonetic = lookup.phonetic || aiEntry?.phonetic || '';
      const mergedAudioUrl = lookup.audioUrl || '';
      const mergedExample = aiEntry?.example || lookup.example || '';
      const mergedType = aiEntry?.type || lookup.type || '';
      const mergedSynonyms =
        aiEntry && aiEntry.synonyms.length > 0 ? aiEntry.synonyms : lookup.synonyms;
      const mergedAntonyms =
        aiEntry && aiEntry.antonyms.length > 0 ? aiEntry.antonyms : lookup.antonyms;
      const mergedDefEn = aiEntry?.definitionEn || lookup.definitionEn || '';
      const anyFound = Boolean(
        aiEntry ||
          lookup.found ||
          mergedMeaningVi ||
          mergedPhonetic ||
          mergedAudioUrl ||
          mergedExample,
      );

      if (!anyFound) {
        setAutoFillNotice({
          kind: 'info',
          text: t(
            'words.autofill_not_found',
            'No dictionary entry found — feel free to fill in the details manually.',
          ),
        });
        return;
      }

      const prevSnap = lastAutoFillRef.current;
      const canReplace = (currentValue: string | undefined, prevAutoValue: string | undefined) => {
        const trimmed = (currentValue || '').trim();
        return !trimmed || (Boolean(prevAutoValue) && trimmed === prevAutoValue);
      };

      const nextMeaning =
        mergedMeaningVi && canReplace(formData.meaningVi, prevSnap?.meaningVi)
          ? mergedMeaningVi
          : formData.meaningVi;
      const nextPhonetic =
        mergedPhonetic && canReplace(formData.phonetic, prevSnap?.phonetic)
          ? mergedPhonetic
          : formData.phonetic || '';
      const nextAudioUrl =
        mergedAudioUrl && canReplace(formData.audioUrl, prevSnap?.audioUrl)
          ? mergedAudioUrl
          : formData.audioUrl || '';
      const nextExample =
        mergedExample && canReplace(formData.example, prevSnap?.example)
          ? mergedExample
          : formData.example || '';
      const validOptionValues = new Set(wordTypeOptions.map((o) => o.value));
      const nextType =
        mergedType && validOptionValues.has(mergedType)
          ? mergedType
          : formData.type;

      const joinedSynonyms = mergedSynonyms.join(', ');
      const joinedAntonyms = mergedAntonyms.join(', ');
      const nextSynonyms =
        joinedSynonyms && canReplace(synonymsText, prevSnap?.synonymsText)
          ? joinedSynonyms
          : synonymsText;
      const nextAntonyms =
        joinedAntonyms && canReplace(antonymsText, prevSnap?.antonymsText)
          ? joinedAntonyms
          : antonymsText;

      setFormData((prev) => ({
        ...prev,
        meaningVi: nextMeaning,
        phonetic: nextPhonetic,
        audioUrl: nextAudioUrl,
        example: nextExample,
        type: nextType,
      }));
      setSynonymsText(nextSynonyms);
      setAntonymsText(nextAntonyms);

      lastAutoFillRef.current = {
        meaningVi: mergedMeaningVi,
        phonetic: mergedPhonetic,
        audioUrl: mergedAudioUrl,
        example: mergedExample,
        synonymsText: joinedSynonyms,
        antonymsText: joinedAntonyms,
      };

      if (aiEntry && aiRes?.source) {
        const providerName = getAiProviderBadgeLabel(aiRes.source);
        setAutoFillNotice({
          kind: 'ok',
          text: mergedDefEn
            ? t('words.autofill_success_ai_with_def', {
                provider: providerName,
                def: mergedDefEn,
                defaultValue: `Auto-filled with ${providerName}! (${mergedDefEn})`,
              })
            : t('words.autofill_success_ai', {
                provider: providerName,
                defaultValue: `Auto-filled with ${providerName}!`,
              }),
        });
      } else {
        setAutoFillNotice({
          kind: 'ok',
          text: mergedDefEn
            ? t('words.autofill_success_with_def', {
                def: mergedDefEn,
                defaultValue: `Auto-filled! (${mergedDefEn})`,
              })
            : t('words.autofill_success', 'Auto-filled details from dictionary!'),
        });
      }
    } finally {
      setIsAutoFilling(false);
    }
  };

  const handlePlayAudioPreview = () => {
    const url = formData.audioUrl?.trim();
    if (!url) return;
    try {
      const audio = new Audio(url);
      void audio.play();
    } catch {
      // Ignore audio playback errors in restricted environments
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    const word = formData.word.trim();
    const meaningVi = formData.meaningVi.trim();
    if (!word || !meaningVi) {
      setValidationError(t('words.required_error', 'Word and Vietnamese meaning are required.'));
      return;
    }
    const synonyms = synonymsText
      .split(',')
      .map((value) => value.trim().slice(0, 100))
      .filter(Boolean)
      .slice(0, 20);
    const antonyms = antonymsText
      .split(',')
      .map((value) => value.trim().slice(0, 100))
      .filter(Boolean)
      .slice(0, 20);
    setValidationError('');
    onSubmit({
      word,
      meaningVi,
      type: formData.type,
      phonetic: formData.phonetic?.trim(),
      audioUrl: formData.audioUrl?.trim(),
      example: formData.example?.trim(),
      synonyms,
      antonyms,
    });
  };

  return (
    <form className="word-form" onSubmit={handleSubmit}>
      <div className="form-group">
        <label htmlFor={wordInputId}>
          {t('words.word')} <span className="required-star" aria-hidden="true">*</span>
        </label>
        <div className="word-input-row">
          <input
            id={wordInputId}
            type="text"
            name="word"
            maxLength={200}
            placeholder={t('words.word_placeholder', 'Enter word...')}
            value={formData.word}
            onChange={(event) => {
              setValidationError('');
              if (autoFillNotice) setAutoFillNotice(null);
              handleChange(event);
            }}
            aria-invalid={Boolean(validationError) && !formData.word.trim()}
            disabled={isLoading}
            required
          />
          <Button
            variant="secondary"
            size="sm"
            type="button"
            className="word-autofill-btn"
            onClick={handleAutoFill}
            isLoading={isAutoFilling}
            disabled={!formData.word.trim() || isLoading || isAutoFilling}
          >
            <Wand2 size={14} />
            {t('words.autofill_btn', 'Auto-fill')}
          </Button>
        </div>
        {autoFillNotice && (
          <p
            role="status"
            className={`word-autofill-status ${autoFillNotice.kind}`}
            data-testid="word-autofill-status"
          >
            {autoFillNotice.text}
          </p>
        )}
      </div>

      <div className="form-group">
        <label htmlFor={meaningInputId}>
          {t('words.meaning_vi')} <span className="required-star" aria-hidden="true">*</span>
        </label>
        <input 
          id={meaningInputId}
          type="text" 
          name="meaningVi" 
          maxLength={2000}
          placeholder={t('words.meaning_placeholder', 'Vietnamese meaning...')} 
          value={formData.meaningVi} 
          onChange={(event) => { setValidationError(''); handleChange(event); }}
          disabled={isLoading}
          required 
        />
      </div>

      <div className="form-row">
        <div className="form-group">
          <CuteSelect 
            label={t('words.type')}
            options={wordTypeOptions}
            value={formData.type}
            onChange={(val) => setFormData({ ...formData, type: val })}
            disabled={isLoading}
          />
        </div>
        <div className="form-group">
          <label htmlFor={phoneticInputId}>{t('words.phonetic', 'Phonetic')}</label>
          <input id={phoneticInputId} type="text" name="phonetic" maxLength={100} placeholder="/ˈwɜːrd/" value={formData.phonetic || ''} onChange={handleChange} disabled={isLoading} />
        </div>
      </div>

      <div className="form-group">
        <label htmlFor={exampleInputId}>{t('words.example')}</label>
        <textarea 
          id={exampleInputId}
          name="example" 
          maxLength={2000}
          placeholder={t('words.example_placeholder', 'How is it used?')} 
          value={formData.example} 
          onChange={handleChange}
          disabled={isLoading}
        />
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor={synonymsInputId}>{t('words.synonyms', 'Synonyms')}</label>
          <input id={synonymsInputId} type="text" maxLength={500} value={synonymsText} onChange={(event) => setSynonymsText(event.target.value)} placeholder={t('words.comma_separated', 'comma separated')} disabled={isLoading} />
        </div>
        <div className="form-group">
          <label htmlFor={antonymsInputId}>{t('words.antonyms', 'Antonyms')}</label>
          <input id={antonymsInputId} type="text" maxLength={500} value={antonymsText} onChange={(event) => setAntonymsText(event.target.value)} placeholder={t('words.comma_separated', 'comma separated')} disabled={isLoading} />
        </div>
      </div>

      <div className="form-group">
        <label htmlFor={audioUrlInputId}>{t('words.audio_url', 'Audio URL')}</label>
        <div className="word-audio-row">
          <input id={audioUrlInputId} type="url" name="audioUrl" maxLength={500} placeholder="https://..." value={formData.audioUrl || ''} onChange={handleChange} disabled={isLoading} />
          {formData.audioUrl?.trim() && (
            <button
              type="button"
              className="word-audio-preview-btn"
              onClick={handlePlayAudioPreview}
              aria-label={t('words.play_audio_preview', 'Play pronunciation audio')}
              title={t('words.play_audio_preview', 'Play pronunciation audio')}
            >
              <Volume2 size={16} />
            </button>
          )}
        </div>
      </div>

      {validationError && <p className="form-error" role="alert">{validationError}</p>}

      <div className="form-actions">
        <Button variant="outline" type="button" onClick={onCancel} disabled={isLoading}>{t('common.cancel')}</Button>
        <Button variant="primary" type="submit" isLoading={isLoading} disabled={isLoading}>
          {initialData ? `${t('common.edit')} ✨` : `${t('common.save')} ✨`}
        </Button>
      </div>
    </form>
  );
};

export default WordForm;
