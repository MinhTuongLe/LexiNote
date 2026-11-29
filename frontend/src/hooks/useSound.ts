import { useCallback } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';

export type SoundEffectType = 'success' | 'error' | 'click' | 'flip' | 'win' | 'pop';

interface ToneStep {
  frequency: number;
  duration: number;
  delay?: number;
  type?: OscillatorType;
  gain?: number;
}

const SOUND_PATTERNS: Record<SoundEffectType, ToneStep[]> = {
  click: [{ frequency: 620, duration: 0.045, type: 'triangle', gain: 0.12 }],
  pop: [{ frequency: 480, duration: 0.06, type: 'sine', gain: 0.14 }],
  flip: [
    { frequency: 340, duration: 0.05, type: 'sine', gain: 0.1 },
    { frequency: 520, duration: 0.06, delay: 0.04, type: 'sine', gain: 0.1 },
  ],
  success: [
    { frequency: 523.25, duration: 0.09, type: 'triangle', gain: 0.15 },
    { frequency: 659.25, duration: 0.12, delay: 0.07, type: 'triangle', gain: 0.16 },
  ],
  error: [
    { frequency: 240, duration: 0.11, type: 'sawtooth', gain: 0.09 },
    { frequency: 190, duration: 0.14, delay: 0.09, type: 'sawtooth', gain: 0.08 },
  ],
  win: [
    { frequency: 523.25, duration: 0.09, type: 'triangle', gain: 0.16 },
    { frequency: 659.25, duration: 0.09, delay: 0.08, type: 'triangle', gain: 0.16 },
    { frequency: 783.99, duration: 0.11, delay: 0.16, type: 'triangle', gain: 0.16 },
    { frequency: 1046.5, duration: 0.22, delay: 0.25, type: 'triangle', gain: 0.18 },
  ],
};

let sharedAudioContext: AudioContext | null = null;

const getAudioContext = (): AudioContext | null => {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioContext) {
    sharedAudioContext = new AudioCtx();
  }
  if (sharedAudioContext.state === 'suspended') {
    void sharedAudioContext.resume().catch(() => undefined);
  }
  return sharedAudioContext;
};

export const useSound = () => {
  const { user } = useSelector((state: RootState) => state.auth);
  const rawSettings = (user?.settings || {}) as Record<string, unknown> & {
    preferences?: { soundEnabled?: boolean };
  };
  const soundEnabled =
    rawSettings.preferences?.soundEnabled ??
    (typeof rawSettings.soundEnabled === 'boolean' ? rawSettings.soundEnabled : true);

  const playSound = useCallback(
    (type: SoundEffectType) => {
      if (!soundEnabled) return;

      const ctx = getAudioContext();
      if (!ctx) return;

      try {
        const now = ctx.currentTime;
        const steps = SOUND_PATTERNS[type];
        steps.forEach((step) => {
          const osc = ctx.createOscillator();
          const gainNode = ctx.createGain();
          const start = now + (step.delay ?? 0);
          const peakGain = step.gain ?? 0.12;

          osc.type = step.type ?? 'sine';
          osc.frequency.setValueAtTime(step.frequency, start);

          gainNode.gain.setValueAtTime(0.0001, start);
          gainNode.gain.exponentialRampToValueAtTime(peakGain, start + 0.01);
          gainNode.gain.exponentialRampToValueAtTime(0.0001, start + step.duration);

          osc.connect(gainNode);
          gainNode.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + step.duration + 0.02);
        });
      } catch (err) {
        console.warn('Sound playback failed:', err);
      }
    },
    [soundEnabled],
  );

  return { playSound };
};
