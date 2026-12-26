import React, { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WORD_TYPES } from '../constants/wordTypes';
import { useGetSettingsQuery } from '../store/apiSlice';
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

const WordForm: React.FC<WordFormProps> = ({
  onSubmit,
  onCancel,
  initialData,
  isLoading = false,
  customWordTypes,
}) => {
  const { data: settingsData } = useGetSettingsQuery(undefined, { skip: Boolean(customWordTypes) });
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
        <input 
          id={wordInputId}
          type="text" 
          name="word" 
          maxLength={200}
          placeholder={t('words.word_placeholder', 'Enter word...')} 
          value={formData.word} 
          onChange={(event) => { setValidationError(''); handleChange(event); }}
          aria-invalid={Boolean(validationError) && !formData.word.trim()}
          disabled={isLoading}
          required 
        />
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
        <input id={audioUrlInputId} type="url" name="audioUrl" maxLength={500} placeholder="https://..." value={formData.audioUrl || ''} onChange={handleChange} disabled={isLoading} />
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
