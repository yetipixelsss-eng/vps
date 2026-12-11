import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/context/AuthContext';
import { AdminTwoFactorCard } from './AdminTwoFactorCard';

describe('AdminTwoFactorCard (WEB-12 Admin 2FA Setup)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    localStorage.setItem(
      'vps_auth_session_v1',
      JSON.stringify({
        user: {
          id: 'u-admin',
          email: 'admin@vps-sourcing.com',
          fullName: 'VPS Admin',
          role: 'admin',
          companyId: null,
        },
        accessToken: 'jwt-admin',
        refreshToken: 'ref-admin',
      }),
    );
  });

  afterEach(() => {
    cleanup();
  });

  it('generates TOTP secret and enables 2FA for authenticated admin', async () => {
    const fetchMock = vi
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            secret: 'JBSWY3DPEHPK3PXP',
            otpauthUrl: 'otpauth://totp/VPS%20Sourcing%20Platform:admin%40vps-sourcing.com?secret=JBSWY3DPEHPK3PXP',
          }),
          { status: 201, headers: { 'content-type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: '2FA enabled successfully' }),
          { status: 201, headers: { 'content-type': 'application/json' } },
        ),
      );

    render(
      <AuthProvider>
        <AdminTwoFactorCard />
      </AuthProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Generate 2FA Secret/i }));

    expect(await screen.findByText('JBSWY3DPEHPK3PXP')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Confirm 6-Digit Code/i), {
      target: { value: '123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Enable 2FA/i }));

    await waitFor(() => {
      expect(screen.getByText(/2FA enabled successfully/i)).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
