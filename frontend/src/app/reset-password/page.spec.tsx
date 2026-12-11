import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ResetPasswordPage from './page';

let searchParamsValue = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useSearchParams: () => searchParamsValue,
}));

describe('ResetPasswordPage (WEB-12 Password Reset)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    searchParamsValue = new URLSearchParams('token=prefilled-tok');
  });

  afterEach(() => {
    cleanup();
  });

  it('validates password match and submits reset-password with token', async () => {
    const fetchMock = vi.spyOn(global, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ message: 'Password updated successfully' }),
        { status: 201, headers: { 'content-type': 'application/json' } },
      ),
    );

    render(<ResetPasswordPage />);

    expect((screen.getByLabelText(/Reset Token/i) as HTMLInputElement).value).toBe('prefilled-tok');

    fireEvent.change(screen.getByLabelText(/^New Password/i), {
      target: { value: 'NewPass123' },
    });
    fireEvent.change(screen.getByLabelText(/Confirm New Password/i), {
      target: { value: 'Mismatch1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));

    expect(await screen.findByText(/Passwords do not match/i)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Confirm New Password/i), {
      target: { value: 'NewPass123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Password Updated/i })).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = JSON.parse((fetchMock.mock.calls[0]?.[1]?.body as string) || '{}');
    expect(body).toEqual({ token: 'prefilled-tok', newPassword: 'NewPass123' });
  });
});
