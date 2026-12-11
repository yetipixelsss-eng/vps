import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/context/AuthContext';
import LoginPage from './page';

const pushMock = vi.fn();
let searchParamsValue = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  useSearchParams: () => searchParamsValue,
}));

function renderLogin() {
  return render(
    <AuthProvider>
      <LoginPage />
    </AuthProvider>,
  );
}

describe('LoginPage (WEB-12 Login & Admin 2FA)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    pushMock.mockReset();
    localStorage.clear();
    searchParamsValue = new URLSearchParams();
  });

  afterEach(() => {
    cleanup();
  });

  it('logs in a verified buyer, persists session, and routes to /portal', async () => {
    const fetchMock = vi.spyOn(global, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          accessToken: 'acc-buyer',
          refreshToken: 'ref-buyer',
          user: {
            id: 'u-buyer',
            email: 'elena@nordicliving.de',
            fullName: 'Elena Lindqvist',
            role: 'buyer',
            companyId: 'c-1',
          },
        }),
        { status: 201, headers: { 'content-type': 'application/json' } },
      ),
    );

    renderLogin();

    fireEvent.change(screen.getByLabelText(/Business Email/i), {
      target: { value: 'elena@nordicliving.de' },
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), {
      target: { value: 'Buyer@12345' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Sign In$/i }));

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith('/portal');
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const saved = JSON.parse(localStorage.getItem('vps_auth_session_v1') || '{}');
    expect(saved.accessToken).toBe('acc-buyer');
    expect(saved.user.role).toBe('buyer');
  });

  it('prompts for 6-digit TOTP when 2FA is required and routes admin to /crm', async () => {
    const fetchMock = vi
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: '2FA verification code required' }),
          { status: 401, headers: { 'content-type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            accessToken: 'acc-admin',
            refreshToken: 'ref-admin',
            user: {
              id: 'u-admin',
              email: 'admin@vps-sourcing.com',
              fullName: 'VPS Admin',
              role: 'admin',
              companyId: null,
            },
          }),
          { status: 201, headers: { 'content-type': 'application/json' } },
        ),
      );

    renderLogin();

    fireEvent.change(screen.getByLabelText(/Business Email/i), {
      target: { value: 'admin@vps-sourcing.com' },
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), {
      target: { value: 'Admin@12345!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Sign In$/i }));

    expect(await screen.findByLabelText(/6-Digit Authenticator Code \(2FA\)/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/6-Digit Authenticator Code \(2FA\)/i), {
      target: { value: '654321' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Verify 2FA & Sign In/i }));

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith('/crm');
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const secondBody = JSON.parse((fetchMock.mock.calls[1]?.[1]?.body as string) || '{}');
    expect(secondBody.totpCode).toBe('654321');
  });

  it('shows link to verify email when backend rejects unverified account', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ message: 'Please verify your email before logging in' }),
        { status: 403, headers: { 'content-type': 'application/json' } },
      ),
    );

    renderLogin();

    fireEvent.change(screen.getByLabelText(/Business Email/i), {
      target: { value: 'new@buyer.com' },
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), {
      target: { value: 'Password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Sign In$/i }));

    expect(await screen.findByText(/Please verify your email before logging in/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Go to email verification/i })).toHaveAttribute(
      'href',
      '/verify-email',
    );
  });
});
