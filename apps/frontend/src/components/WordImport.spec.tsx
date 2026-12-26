import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import WordImport from './WordImport';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, defaultOrOpts?: string | Record<string, unknown>) => {
      if (typeof defaultOrOpts === 'string') return defaultOrOpts;
      if (defaultOrOpts && typeof defaultOrOpts === 'object' && 'count' in defaultOrOpts) {
        return `${key}:${String(defaultOrOpts.count)}`;
      }
      return key;
    },
  }),
}));

describe('WordImport', () => {
  it('imports pasted Quizlet / Anki TSV rows with Anki headers stripped and supports order swapping', async () => {
    const onImport = vi.fn();
    render(<WordImport onImport={onImport} onCancel={vi.fn()} />);

    fireEvent.click(screen.getByRole('tab', { name: /Quizlet \/ Anki/i }));

    const textarea = screen.getByRole('textbox', { name: /Quizlet \/ Anki/i });
    fireEvent.change(textarea, {
      target: {
        value: '#separator:tab\n#html:true\n<b>resilience</b>\tsự kiên cường\tnoun\tKeep going.\nmitigate\tgiảm nhẹ',
      },
    });

    await waitFor(() => {
      expect(screen.getByText('words.preview_count:2')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'words.import_all' }));

    expect(onImport).toHaveBeenCalledWith([
      {
        word: 'resilience',
        meaningVi: 'sự kiên cường',
        type: 'noun',
        example: 'Keep going.',
        phonetic: '',
        audioUrl: '',
      },
      {
        word: 'mitigate',
        meaningVi: 'giảm nhẹ',
        type: 'other',
        example: '',
        phonetic: '',
        audioUrl: '',
      },
    ]);

    // Toggle swap order (Meaning -> Word)
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.change(textarea, {
      target: { value: 'thẳng thắn\tcandid' },
    });

    await waitFor(() => {
      expect(screen.getByText('candid')).toBeInTheDocument();
    });
  });

  it('inserts sample cards via Insert sample button', async () => {
    render(<WordImport onImport={vi.fn()} onCancel={vi.fn()} />);

    fireEvent.click(screen.getByRole('tab', { name: /Quizlet \/ Anki/i }));
    fireEvent.click(screen.getByRole('button', { name: /Insert sample/i }));

    await waitFor(() => {
      expect(screen.getByText('words.preview_count:3')).toBeInTheDocument();
    });
  });

  it('rejects legacy .xls files with a clear guidance message', () => {
    const { container } = render(<WordImport onImport={vi.fn()} onCancel={vi.fn()} />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;

    const legacyFile = new File(['dummy'], 'old-vocab.xls', { type: 'application/vnd.ms-excel' });
    fireEvent.change(input, { target: { files: [legacyFile] } });

    expect(
      screen.getByText(/Legacy \.xls files are not supported/i),
    ).toBeInTheDocument();
  });
});
