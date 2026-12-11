import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/context/AuthContext';
import CrmPage from './page';

const replaceMock = vi.fn();
let searchParamsValue = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock, push: vi.fn() }),
  useSearchParams: () => searchParamsValue,
}));

function renderCrm() {
  return render(
    <AuthProvider>
      <CrmPage />
    </AuthProvider>,
  );
}

function seedSession(role: string, fullName = 'VPS Staff') {
  localStorage.setItem(
    'vps_auth_session_v1',
    JSON.stringify({
      user: {
        id: 'staff-1',
        email: `${role}@vps-sourcing.com`,
        fullName,
        role,
        companyId: null,
      },
      accessToken: `jwt-${role}`,
      refreshToken: `ref-${role}`,
    }),
  );
}

function jsonOk(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('CrmPage (MOD-05 / MOD-06 Internal VPS CRM)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    replaceMock.mockReset();
    localStorage.clear();
    searchParamsValue = new URLSearchParams();
  });

  afterEach(() => {
    cleanup();
  });

  it('requires authentication when signed out', async () => {
    renderCrm();
    expect(await screen.findByText(/VPS CRM Access Required/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Sign In to CRM/i })).toHaveAttribute(
      'href',
      '/login?next=/crm',
    );
  });

  it('blocks buyer role and directs to /portal', async () => {
    seedSession('buyer', 'Elena Buyer');
    renderCrm();
    expect(await screen.findByText(/Internal VPS Team Access Only/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open Buyer Portal/i })).toHaveAttribute(
      'href',
      '/portal',
    );
  });

  it('restricts tabs by RBAC role for qc_staff', async () => {
    seedSession('qc_staff', 'Quality Inspector');
    vi.spyOn(global, 'fetch').mockResolvedValue(
      jsonOk({
        period: { from: '2026-01-01', to: '2026-01-31' },
        totalBuyers: 2,
        newBuyers: 1,
        totalRfqs: 4,
        pendingRfqs: 2,
        quotationsSent: 3,
        pendingQuotations: 1,
        approvedQuotations: 1,
        activeOrders: 2,
        pendingProduction: 1,
        pendingInspection: 1,
        shipmentsDispatched: 0,
      }),
    );

    renderCrm();
    expect(await screen.findByText(/11-KPI Operations Dashboard/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sampling \/ QC \/ Logistics/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Users, Audit & 2FA/i })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Quotations & Control Gate/i }),
    ).not.toBeInTheDocument();
  });

  it('renders 11 KPIs for admin, supports Commercial Control Gate order confirm, and loads Admin tab', async () => {
    seedSession('admin', 'VPS Admin');

    const fetchMock = vi.spyOn(global, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = (init?.method || 'GET').toUpperCase();

      if (url.includes('/operations/dashboard')) {
        return jsonOk({
          period: { from: '2026-01-01', to: '2026-01-31' },
          totalBuyers: 12,
          newBuyers: 3,
          totalRfqs: 19,
          pendingRfqs: 4,
          quotationsSent: 11,
          pendingQuotations: 2,
          approvedQuotations: 5,
          activeOrders: 6,
          pendingProduction: 2,
          pendingInspection: 1,
          shipmentsDispatched: 8,
        });
      }
      if (url.includes('/quotations?') && method === 'GET') {
        return jsonOk({
          items: [
            {
              id: 'quot-accepted-1',
              quotation_number: 'QUOT-2026-0099',
              buyer_company_id: 'comp-1',
              buyer_company_name: 'Nordic Living GmbH',
              rfq_id: 'rfq-1',
              rfq_number: 'RFQ-2026-0099',
              current_version: 1,
              status: 'Accepted',
              currency: 'USD',
              incoterms: 'FOB Mundra',
              payment_terms: '30% Advance',
              valid_until: '2027-01-01',
              created_at: '2026-05-01T00:00:00Z',
            },
          ],
          total: 1,
          page: 1,
          limit: 50,
        });
      }
      if (url.endsWith('/orders/confirm-from-quotation') && method === 'POST') {
        return jsonOk({ id: 'ord-new', order_number: 'ORD-2026-0099' }, 201);
      }
      if (url.includes('/orders?limit=50')) {
        return jsonOk({
          items: [
            {
              id: 'ord-new',
              order_number: 'ORD-2026-0099',
              buyer_company_name: 'Nordic Living GmbH',
              quotation_number: 'QUOT-2026-0099',
              buyer_po_reference: 'PO-NL-99',
              delivery_destination: 'Hamburg, Germany',
              status: 'Confirmed',
              created_at: '2026-05-02T00:00:00Z',
            },
          ],
          total: 1,
          page: 1,
          limit: 50,
        });
      }
      if (url.endsWith('/users') && method === 'GET') {
        return jsonOk([
          {
            id: 'staff-1',
            full_name: 'VPS Admin',
            email: 'admin@vps-sourcing.com',
            role_code: 'admin',
            is_active: true,
            is_approved: true,
            two_factor_enabled: false,
          },
        ]);
      }
      if (url.includes('/users/audit-logs')) {
        return jsonOk([
          {
            id: 'log-1',
            actor_role: 'admin',
            action: 'ORDER_CONFIRMED',
            entity_type: 'order',
            entity_id: 'ord-new',
            created_at: '2026-05-02T00:00:00Z',
          },
        ]);
      }
      return jsonOk({});
    });

    renderCrm();

    expect(await screen.findByText('Total Buyers')).toBeInTheDocument();
    expect(screen.getByText('19')).toBeInTheDocument();
    expect(screen.getByText('Shipments Dispatched')).toBeInTheDocument();

    // Open Quotations tab and trigger Commercial Control Gate confirmation
    fireEvent.click(screen.getByRole('button', { name: /Quotations & Control Gate/i }));
    expect(await screen.findByText('QUOT-2026-0099')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Confirm Order/i }));
    expect(await screen.findByText(/Commercial Control Gate/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Buyer PO Reference/i), {
      target: { value: 'PO-NL-99' },
    });
    fireEvent.change(screen.getByLabelText(/Delivery Destination/i), {
      target: { value: 'Hamburg, Germany' },
    });
    const gateCheckboxes = screen.getAllByRole('checkbox');
    fireEvent.click(gateCheckboxes[0]);
    fireEvent.click(gateCheckboxes[1]);
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Create Order/i }));

    expect(await screen.findByText('ORD-2026-0099')).toBeInTheDocument();

    // Open Admin tab and check 2FA + users + audit log
    fireEvent.click(screen.getByRole('button', { name: /Users, Audit & 2FA/i }));
    expect(
      await screen.findByText(/Administrator Two-Factor Authentication/i),
    ).toBeInTheDocument();
    expect(screen.getByText('ORDER_CONFIRMED')).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalled();
  });
});
