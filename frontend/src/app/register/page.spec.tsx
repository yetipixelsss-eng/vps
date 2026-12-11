import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BUSINESS_TYPES } from '@/types/vps';
import RegisterPage from './page';

describe('RegisterPage (WEB-11 Buyer Registration)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders all 8 BRD business types and mandatory registration fields', () => {
    render(<RegisterPage />);

    const select = screen.getByLabelText(/Business Type/i) as HTMLSelectElement;
    const optionValues = Array.from(select.options).map((o) => o.value);
    expect(optionValues).toEqual([...BUSINESS_TYPES]);
    expect(screen.getByLabelText(/Company Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Contact Person/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Business Email/i)).toBeInTheDocument();
  });

  it('blocks submission if Terms and Privacy Policy are not accepted', async () => {
    const fetchSpy = vi.spyOn(global, 'fetch');
    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText(/Company Name/i), { target: { value: 'Acme Import' } });
    fireEvent.change(screen.getByLabelText(/Contact Person/i), { target: { value: 'John Doe' } });
    fireEvent.change(screen.getByLabelText(/Business Email/i), { target: { value: 'john@acme.com' } });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), { target: { value: '+1 555 0100' } });
    fireEvent.change(screen.getByLabelText(/Country/i), { target: { value: 'USA' } });
    fireEvent.change(screen.getByLabelText(/^Password/i), { target: { value: 'Secret123' } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: 'Secret123' } });

    fireEvent.click(screen.getByRole('button', { name: /Create Buyer Account/i }));

    expect(
      await screen.findByText(/must accept both Terms & Conditions and the Privacy Policy/i),
    ).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('submits registration and verifies email successfully', async () => {
    const fetchMock = vi
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            message: 'Registration received. Please verify your email.',
            userId: 'u-1',
            companyId: 'c-1',
            devVerificationToken: 'tok-123',
          }),
          { status: 201, headers: { 'content-type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: 'Email verified successfully', email: 'john@acme.com' }),
          { status: 201, headers: { 'content-type': 'application/json' } },
        ),
      );

    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText(/Company Name/i), { target: { value: 'Acme Import' } });
    fireEvent.change(screen.getByLabelText(/Contact Person/i), { target: { value: 'John Doe' } });
    fireEvent.change(screen.getByLabelText(/Business Email/i), { target: { value: 'john@acme.com' } });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), { target: { value: '+1 555 0100' } });
    fireEvent.change(screen.getByLabelText(/Country/i), { target: { value: 'USA' } });
    fireEvent.change(screen.getByLabelText(/^Password/i), { target: { value: 'Secret123' } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: 'Secret123' } });

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    fireEvent.click(checkboxes[1]);

    fireEvent.click(screen.getByRole('button', { name: /Create Buyer Account/i }));

    expect(await screen.findByText(/Verify Your Business Email/i)).toBeInTheDocument();
    expect((screen.getByLabelText(/Verification Token/i) as HTMLInputElement).value).toBe('tok-123');

    fireEvent.click(screen.getByRole('button', { name: /Verify Email/i }));

    await waitFor(() => {
      expect(screen.getByText(/Email Verified Successfully/i)).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
