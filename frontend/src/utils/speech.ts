export interface SpeakOptions {
  voiceLang?: string;
  rate?: number;
  pitch?: number;
  audioUrl?: string | null;
}

let activeAudio: HTMLAudioElement | null = null;

const speakWithTts = (text: string, lang: string, rate: number, pitch: number) => {
  if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = rate;
    utterance.pitch = pitch;
    window.speechSynthesis.speak(utterance);
  } catch (err) {
    console.warn('Speech synthesis error:', err);
  }
};

/**
 * Pronounce a word: prefers provided audioUrl (if valid), falling back to Web Speech API TTS.
 */
export const speakText = (
  text: string,
  langOrOptions: string | SpeakOptions = 'en-US',
  rate = 0.9,
  pitch = 1,
  audioUrl?: string | null,
) => {
  const options: SpeakOptions =
    typeof langOrOptions === 'object' && langOrOptions !== null
      ? langOrOptions
      : { voiceLang: langOrOptions, rate, pitch, audioUrl };

  const resolvedLang = options.voiceLang || 'en-US';
  const resolvedRate = options.rate ?? 0.9;
  const resolvedPitch = options.pitch ?? 1;
  const resolvedAudioUrl = options.audioUrl?.trim();

  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }

  if (resolvedAudioUrl && typeof Audio !== 'undefined') {
    try {
      const audio = new Audio(resolvedAudioUrl);
      activeAudio = audio;
      audio.playbackRate = Math.min(2, Math.max(0.5, resolvedRate));
      audio.play().catch(() => {
        if (activeAudio === audio) activeAudio = null;
        speakWithTts(text, resolvedLang, resolvedRate, resolvedPitch);
      });
      return;
    } catch {
      // Fallback to TTS below
    }
  }

  speakWithTts(text, resolvedLang, resolvedRate, resolvedPitch);
};
