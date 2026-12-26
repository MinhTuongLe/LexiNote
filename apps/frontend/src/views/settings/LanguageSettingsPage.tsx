import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Volume2, Languages, Plus, X, Tag,
} from 'lucide-react';
import BackButton from '../../components/BackButton';
import { useUpdateSettingsMutation, useGetSettingsQuery } from '../../store/apiSlice';
import { useCuteDialog } from '../../context/useCuteDialog';
import Button from '../../components/Button';
import Card from '../../components/Card';
import CuteSelect from '../../components/CuteSelect';
import { speakText } from '../../utils/speech';
import { getApiErrorMessage } from '../../utils/errorUtils';
import type { UpdateSettingsPayload } from '../../types';
import './SettingsPage.css';

interface LanguageSettingsPageProps {
  onBack: () => void;
}

const LanguageSettingsPage: React.FC<LanguageSettingsPageProps> = ({ onBack }) => {
  const { t } = useTranslation();
  const { showAlert, showConfirm } = useCuteDialog();
  const [updateSettings, { isLoading: isUpdating }] = useUpdateSettingsMutation();
  const { data: settingsData, isLoading, isError, refetch } = useGetSettingsQuery();

  const flashcardFront = settingsData?.preferences?.flashcardFront ?? 'en';
  const autoSpeak = settingsData?.audio?.autoSpeak ?? true;
  const voiceLang = settingsData?.audio?.voiceLang ?? 'en-US';
  const remoteRate = settingsData?.audio?.rate ?? 1;
  const remotePitch = settingsData?.audio?.pitch ?? 1;
  const [draftRate, setDraftRate] = useState<number | null>(null);
  const [draftPitch, setDraftPitch] = useState<number | null>(null);
  const rate = draftRate ?? remoteRate;
  const pitch = draftPitch ?? remotePitch;
  const audioTimerRef = useRef<number | null>(null);
  const customWordTypes = settingsData?.wordTypes?.custom ?? [];
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeLabel, setNewTypeLabel] = useState('');

  useEffect(() => {
    return () => {
      if (audioTimerRef.current !== null) {
        window.clearTimeout(audioTimerRef.current);
      }
    };
  }, []);

  const scheduleAudioUpdate = (patch: { rate?: number; pitch?: number }) => {
    if (audioTimerRef.current !== null) {
      window.clearTimeout(audioTimerRef.current);
    }
    audioTimerRef.current = window.setTimeout(() => {
      audioTimerRef.current = null;
      void saveSettings({ audio: patch }).finally(() => {
        if (patch.rate !== undefined) setDraftRate(null);
        if (patch.pitch !== undefined) setDraftPitch(null);
      });
    }, 300);
  };

  const saveSettings = async (payload: UpdateSettingsPayload) => {
    try {
      await updateSettings(payload).unwrap();
    } catch (error: unknown) {
      showAlert(
        t('common.error'),
        getApiErrorMessage(error, t('settings.update_error', 'Failed to update settings')),
        'error',
      );
    }
  };

  const handleAddWordType = async () => {
    if (!newTypeName.trim() || !newTypeLabel.trim()) {
      showAlert(t('settings.missing_title'), t('settings.type_fields_required'), 'error');
      return;
    }

    const value = newTypeName.toLowerCase().trim().replace(/\s+/g, '_');

    const systemTypes = settingsData?.wordTypes?.system || [];
    const existsInDefaults = systemTypes.includes(value);
    const existsInCustom = customWordTypes.some((item) => item.value === value);

    if (existsInDefaults || existsInCustom) {
      showAlert(t('settings.exists_title'), t('settings.type_exists'), 'error');
      return;
    }

    const updatedTypes = [...customWordTypes, { value, label: newTypeLabel.trim() }];
    try {
      await updateSettings({ wordTypes: updatedTypes }).unwrap();
      const addedLabel = newTypeLabel.trim();
      setNewTypeName('');
      setNewTypeLabel('');
      showAlert(t('settings.added_title'), t('settings.type_added', { label: addedLabel }), 'success');
    } catch (error: unknown) {
      showAlert(t('common.error'), getApiErrorMessage(error, t('settings.add_type_error', 'Failed to add word type')), 'error');
    }
  };

  const handleDeleteWordType = (value: string) => {
    showConfirm(
      t('settings.delete_type_title'),
      t('settings.delete_type_msg'),
      async () => {
        const updatedTypes = customWordTypes.filter((item) => item.value !== value);
        try {
          await updateSettings({ wordTypes: updatedTypes }).unwrap();
          showAlert(t('settings.deleted_title'), t('settings.type_deleted'), 'success');
        } catch (error: unknown) {
          showAlert(t('common.error'), getApiErrorMessage(error, t('settings.delete_type_error', 'Failed to delete word type')), 'error');
        }
      },
    );
  };

  const flashcardOptions = [
    { value: 'en', label: t('profile.flashcard_en') },
    { value: 'vi', label: t('profile.flashcard_vi') },
  ];

  const voiceLangOptions = [
    { value: 'en-US', label: t('settings.voice_en_us', 'English (US)') },
    { value: 'en-GB', label: t('settings.voice_en_gb', 'English (UK)') },
    { value: 'en-AU', label: t('settings.voice_en_au', 'English (AU)') },
  ];

  return (
    <div className="settings-page">
      <div className="settings-back">
        <BackButton onClick={onBack} variant="outline" />
      </div>

      <Card className="settings-main-card">
        <div className="settings-hero">
          <div className="settings-icon-large" style={{ backgroundColor: 'var(--secondary-soft)', color: 'var(--primary)' }}>
            <Languages size={40} />
          </div>
          <h2>{t('settings.language_settings_title') || 'Language Settings'}</h2>
          <p>{t('settings.language_settings_desc') || 'Manage word types and study preferences'}</p>
        </div>

        {isLoading ? (
          <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px 0' }}>
            {t('common.loading')}
          </p>
        ) : isError ? (
          <div role="alert" style={{ textAlign: 'center', padding: '24px 0' }}>
            <p style={{ marginBottom: 12, color: 'var(--text-muted)' }}>
              {t('settings.load_error', 'Could not load your settings.')}
            </p>
            <Button variant="outline" onClick={() => refetch()}>
              {t('common.retry', 'Retry')}
            </Button>
          </div>
        ) : (
          <div className="settings-list">
            {/* Study & Pronunciation Options */}
            <div className="settings-group">
              <div className="settings-header">
                <Volume2 className="settings-icon" size={20} />
                <h4>{t('profile.study_options')}</h4>
              </div>
              <div className="settings-content">
                <div className="setting-item">
                  <div className="setting-label">
                    <span>{t('profile.auto_speak', 'Auto pronunciation')}</span>
                    <p>{t('profile.auto_speak_desc', 'Speak each word when a study card opens.')}</p>
                  </div>
                  <label className="cute-switch">
                    <input
                      type="checkbox"
                      aria-label={t('profile.auto_speak', 'Auto pronunciation')}
                      checked={autoSpeak}
                      onChange={(event) => {
                        void saveSettings({ audio: { autoSpeak: event.target.checked } });
                      }}
                    />
                    <span className="slider"></span>
                  </label>
                </div>

                <div className="setting-item">
                  <div className="setting-label">
                    <span>{t('settings.voice_accent', 'Voice accent')}</span>
                    <p>{t('settings.voice_accent_desc', 'Choose your preferred English pronunciation accent.')}</p>
                  </div>
                  <CuteSelect
                    options={voiceLangOptions}
                    value={voiceLang}
                    onChange={(val) => {
                      void saveSettings({ audio: { voiceLang: val } });
                    }}
                    className="settings-cute-select"
                    align="right"
                  />
                </div>

                <div className="setting-item">
                  <div className="setting-label">
                    <span>{t('settings.speech_rate', 'Speech speed')} ({rate.toFixed(1)}x)</span>
                    <p>{t('settings.speech_rate_desc', 'Adjust how fast words are pronounced.')}</p>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1.5}
                    step={0.1}
                    value={rate}
                    aria-label={t('settings.speech_rate', 'Speech speed')}
                    onChange={(event) => {
                      const nextRate = Number(event.target.value);
                      setDraftRate(nextRate);
                      scheduleAudioUpdate({ rate: nextRate });
                    }}
                    style={{ width: 140, padding: 0, border: 'none', boxShadow: 'none' }}
                  />
                </div>

                <div className="setting-item">
                  <div className="setting-label">
                    <span>{t('settings.speech_pitch', 'Voice pitch')} ({pitch.toFixed(1)})</span>
                    <p>{t('settings.speech_pitch_desc', 'Adjust the pitch of spoken pronunciation.')}</p>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1.5}
                    step={0.1}
                    value={pitch}
                    aria-label={t('settings.speech_pitch', 'Voice pitch')}
                    onChange={(event) => {
                      const nextPitch = Number(event.target.value);
                      setDraftPitch(nextPitch);
                      scheduleAudioUpdate({ pitch: nextPitch });
                    }}
                    style={{ width: 140, padding: 0, border: 'none', boxShadow: 'none' }}
                  />
                </div>

                <div className="setting-item">
                  <div className="setting-label">
                    <span>{t('settings.test_voice', 'Test pronunciation')}</span>
                    <p>{t('settings.test_voice_desc', 'Preview your current accent, speed, and pitch.')}</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => speakText('LexiNote helps you remember vocabulary effortlessly.', { voiceLang, rate, pitch })}
                  >
                    <Volume2 size={16} /> {t('settings.test_voice_btn', 'Play sample')}
                  </Button>
                </div>

                <div className="setting-item">
                  <div className="setting-label">
                    <span>{t('profile.flashcard_start')}</span>
                    <p>{t('profile.flashcard_start_desc')}</p>
                  </div>
                  <CuteSelect
                    options={flashcardOptions}
                    value={flashcardFront}
                    onChange={(val) => {
                      void saveSettings({ flashcardFront: val as 'en' | 'vi' });
                    }}
                    className="settings-cute-select"
                    align="right"
                  />
                </div>
              </div>
            </div>

            <div className="settings-divider"></div>

            {/* Custom Word Types */}
            <div className="settings-group">
              <div className="settings-header">
                <Tag className="settings-icon" size={20} />
                <h4>{t('settings.word_types_manager')}</h4>
              </div>
              <div className="settings-content">
                <p className="settings-hint">{t('settings.word_types_hint')}</p>

                <div className="word-types-management">
                  <div className="types-section">
                    <h5 className="section-subtitle">{t('settings.default_types')}</h5>
                    <div className="types-grid system">
                      {(settingsData?.wordTypes?.system || []).map((type) => (
                        <div key={type} className="type-pill system">
                          {t(`library.word_types.${type}`)}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="types-section">
                    <h5 className="section-subtitle">{t('settings.your_categories')}</h5>
                    {customWordTypes.length === 0 ? (
                      <div className="empty-custom-types">
                        <Tag size={32} opacity={0.2} />
                        <p>{t('settings.no_custom_types')}</p>
                      </div>
                    ) : (
                      <div className="types-grid custom">
                        {customWordTypes.map((type) => (
                          <div key={type.value} className="type-card-mini animate-pop">
                            <div className="type-card-content">
                              <span className="type-card-label">{type.label}</span>
                              <span className="type-card-value">{type.value}</span>
                            </div>
                            <button
                              type="button"
                              className="delete-type-btn-mini"
                              onClick={() => handleDeleteWordType(type.value)}
                              title={t('common.delete')}
                              aria-label={t('common.delete')}
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <form className="add-type-form" onSubmit={(e) => { e.preventDefault(); void handleAddWordType(); }}>
                  <div className="form-title">
                    <strong>{t('settings.add_new_type')}</strong>
                  </div>
                  <div className="form-inputs">
                    <div className="input-field">
                      <label>{t('settings.value_label')}</label>
                      <input
                        type="text"
                        placeholder={t('settings.value_placeholder')}
                        value={newTypeName}
                        onChange={(e) => setNewTypeName(e.target.value)}
                      />
                    </div>
                    <div className="input-field">
                      <label>{t('settings.label_label')}</label>
                      <input
                        type="text"
                        placeholder={t('settings.label_placeholder')}
                        value={newTypeLabel}
                        onChange={(e) => setNewTypeLabel(e.target.value)}
                      />
                    </div>
                  </div>
                  <Button variant="primary" type="submit" isLoading={isUpdating} disabled={isUpdating} style={{ width: '100%', marginTop: '8px' }}>
                    <Plus size={16} /> {t('settings.add_type')}
                  </Button>
                </form>
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};

export default LanguageSettingsPage;
