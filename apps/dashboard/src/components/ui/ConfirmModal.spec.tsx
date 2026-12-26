import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ConfirmModal from './ConfirmModal';

describe('ConfirmModal', () => {
  it('renders a non-empty dialog heading and stays open if onConfirm returns false or rejects', async () => {
    const onClose = vi.fn();
    const failingConfirm = vi.fn().mockResolvedValue(false);

    const { rerender } = render(
      <ConfirmModal
        isOpen
        onClose={onClose}
        onConfirm={failingConfirm}
        title="Delete User"
        description="Are you sure?"
        confirmText="Delete"
      />
    );

    const dialog = screen.getByRole('dialog', { name: 'Delete User' });
    expect(dialog).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(failingConfirm).toHaveBeenCalledTimes(1));
    expect(onClose).not.toHaveBeenCalled();

    const throwingConfirm = vi.fn().mockRejectedValue(new Error('Network error'));
    rerender(
      <ConfirmModal
        isOpen
        onClose={onClose}
        onConfirm={throwingConfirm}
        title="Delete User"
        description="Are you sure?"
        confirmText="Delete"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(throwingConfirm).toHaveBeenCalledTimes(1));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes when onConfirm resolves cleanly', async () => {
    const onClose = vi.fn();
    const okConfirm = vi.fn().mockResolvedValue(undefined);

    render(
      <ConfirmModal
        isOpen
        onClose={onClose}
        onConfirm={okConfirm}
        title="Confirm Action"
        description="Proceed?"
        confirmText="Yes"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});
