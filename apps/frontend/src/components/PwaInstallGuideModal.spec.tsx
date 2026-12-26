import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import PwaInstallGuideModal from './PwaInstallGuideModal';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, defaultOrOpts?: string | { defaultValue?: string }) => {
      if (typeof defaultOrOpts === 'string') return defaultOrOpts;
      return defaultOrOpts?.defaultValue ?? _key;
    },
  }),
}));

describe('PwaInstallGuideModal', () => {
  it('renders 4-step iOS push guide when opened in push context', () => {
    render(
      <PwaInstallGuideModal
        isOpen={true}
        onClose={vi.fn()}
        context="push"
        initialPlatform="ios"
      />,
    );

    expect(screen.getByText('Enable Push on iPhone / iPad')).toBeInTheDocument();
    expect(screen.getByText('Tap the Share icon in Safari')).toBeInTheDocument();
    expect(screen.getByText('Select "Add to Home Screen"')).toBeInTheDocument();
    expect(screen.getByText('Open LexiNote from your Home Screen')).toBeInTheDocument();
    expect(screen.getByText('Turn on Push Reminders')).toBeInTheDocument();
    expect(
      screen.getByText(/Completely optional — you can keep using LexiNote directly in your browser/i),
    ).toBeInTheDocument();
  });

  it('allows switching between iPhone / iPad, Android, and Desktop tabs and triggers 1-tap install when available', () => {
    const onDirectInstall = vi.fn();
    render(
      <PwaInstallGuideModal
        isOpen={true}
        onClose={vi.fn()}
        context="install"
        initialPlatform="desktop"
        canDirectInstall={true}
        onDirectInstall={onDirectInstall}
      />,
    );

    expect(screen.getByTestId('pwa-guide-steps-desktop')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Install App/i }));
    expect(onDirectInstall).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('tab', { name: /Android/i }));
    expect(screen.getByTestId('pwa-guide-steps-android')).toBeInTheDocument();
    expect(screen.getByText(/Open browser menu/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /iPhone \/ iPad/i }));
    expect(screen.getByTestId('pwa-guide-steps-ios')).toBeInTheDocument();
    expect(screen.queryByText('Turn on Push Reminders')).not.toBeInTheDocument();
  });
});
