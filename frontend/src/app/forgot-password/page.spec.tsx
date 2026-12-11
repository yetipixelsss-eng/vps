import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ForgotPasswordPage from './page';

describe('ForgotPasswordPage (WEB-12 Password Recovery)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('requests a reset token and exposes reset link when devResetToken is returned', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          message: 'If the account exists, a password reset instruction has been generated.',
          devResetToken: 'reset-tok-abc',
        }),
        { status: 201, headers: { 'content-type': 'application/json' } },
      ),
    );

    render(<ForgotPasswordPage />);

    fireEvent.change(screen.getByLabelText(/Business Email/i), {
      target: { value: 'elena@nordicliving.de' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Request Password Reset/i }));

    expect(await screen.findByText(/Check Your Email/i)).toBeInTheDocument();
    expect(screen.getByText('reset-tok-abc')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Continue to Reset Password/i })).toHaveAttribute(
      'href',
      '/reset-password?token=reset-tok-abc',
    );
  });
});
