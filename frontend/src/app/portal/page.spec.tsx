import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/context/AuthContext';
import { RfqBasketProvider } from '@/context/RfqBasketContext';
import BuyerPortalPage from './page';

const replaceMock = vi.fn();
let searchParamsValue = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock, push: vi.fn() }),
  useSearchParams: () => searchParamsValue,
}));

function renderPortal() {
  return render(
    <AuthProvider>
      <RfqBasketProvider>
        <BuyerPortalPage />
      </RfqBasketProvider>
    </AuthProvider>,
  );
}

function seedBuyerSession() {
  localStorage.setItem(
    'vps_auth_session_v1',
    JSON.stringify({
      user: {
        id: 'buyer-1',
        email: 'elena@nordicliving.de',
        fullName: 'Elena Lindqvist',
        role: 'buyer',
        companyId: 'comp-1',
      },
      accessToken: 'jwt-buyer-1',
      refreshToken: 'ref-buyer-1',
    }),
  );
}

describe('BuyerPortalPage (MOD-03 Buyer Portal)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    replaceMock.mockReset();
    localStorage.clear();
    searchParamsValue = new URLSearchParams();
  });

  afterEach(() => {
    cleanup();
  });

  it('shows Buyer Portal Access Required when unauthenticated', async () => {
    renderPortal();
    expect(await screen.findByText(/Buyer Portal Access Required/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Sign In to Buyer Portal/i })).toHaveAttribute(
      'href',
      '/login?next=/portal',
    );
  });

  it('shows Buyer Role Required and CRM link for internal staff role', async () => {
    localStorage.setItem(
      'vps_auth_session_v1',
      JSON.stringify({
        user: {
          id: 'staff-1',
          email: 'admin@vps-sourcing.com',
          fullName: 'VPS Admin',
          role: 'admin',
          companyId: null,
        },
        accessToken: 'jwt-admin',
        refreshToken: 'ref-admin',
      }),
    );

    renderPortal();
    expect(await screen.findByText(/Buyer Role Required/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Go to VPS CRM/i })).toHaveAttribute('href', '/crm');
  });

  it('loads buyer workspace and supports quotation response, order tracking, and profile update', async () => {
    seedBuyerSession();

    const jsonOk = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      });

    const fetchMock = vi.spyOn(global, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = (init?.method || 'GET').toUpperCase();

      if (url.endsWith('/buyers/me/profile') && method === 'GET') {
        return jsonOk({
          id: 'comp-1',
          company_name: 'Nordic Living GmbH',
          business_type: 'Importer',
          country: 'Germany',
          website: 'https://nordicliving.de',
          address: 'Hamburg',
          product_interest: 'Brass Decor',
          is_active: true,
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
        });
      }
      if (url.endsWith('/buyers/me/profile') && method === 'PATCH') {
        return jsonOk({
          id: 'comp-1',
          company_name: 'Nordic Living International GmbH',
          business_type: 'Importer',
          country: 'Germany',
          website: 'https://nordicliving.de',
          address: 'Hamburg Port',
          product_interest: 'Brass Decor',
          is_active: true,
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-02T00:00:00Z',
        });
      }
      if (url.includes('/rfqs/my?limit=50')) {
        return jsonOk({
          items: [
            {
              id: 'rfq-1',
              rfq_number: 'RFQ-2026-0001',
              buyer_company_id: 'comp-1',
              contact_person: 'Elena Lindqvist',
              email: 'elena@nordicliving.de',
              destination_country: 'Germany',
              required_delivery_date: '2026-06-01',
              status: 'Quotation Sent',
              item_count: 1,
              submitted_at: '2026-05-01T00:00:00Z',
              created_at: '2026-05-01T00:00:00Z',
            },
          ],
          total: 1,
          page: 1,
          limit: 50,
        });
      }
      if (url.endsWith('/rfqs/custom-sourcing/my')) return jsonOk([]);
      if (url.endsWith('/quotations/my')) {
        return jsonOk([
          {
            id: 'quot-1',
            quotation_number: 'QUOT-2026-0001',
            rfq_id: 'rfq-1',
            rfq_number: 'RFQ-2026-0001',
            current_version: 1,
            status: 'Sent',
            currency: 'USD',
            incoterms: 'FOB Mundra',
            payment_terms: '30% Advance',
            valid_until: '2027-01-15',
            sent_at: '2026-05-02T00:00:00Z',
            viewed_at: null,
            created_at: '2026-05-02T00:00:00Z',
          },
        ]);
      }
      if (url.endsWith('/quotations/my/quot-1')) {
        return jsonOk({
          id: 'quot-1',
          quotation_number: 'QUOT-2026-0001',
          rfq_id: 'rfq-1',
          rfq_number: 'RFQ-2026-0001',
          current_version: 1,
          status: 'Viewed',
          currency: 'USD',
          incoterms: 'FOB Mundra',
          payment_terms: '30% Advance',
          valid_until: '2027-01-15',
          sent_at: '2026-05-02T00:00:00Z',
          viewed_at: '2026-05-03T00:00:00Z',
          created_at: '2026-05-02T00:00:00Z',
          versions: [
            {
              id: 'ver-1',
              version_number: 1,
              revision_reason: null,
              currency: 'USD',
              incoterms: 'FOB Mundra',
              payment_terms: '30% Advance',
              packaging_conditions: 'Export cartons',
              general_remarks: null,
              valid_until: '2027-01-15',
              created_at: '2026-05-02T00:00:00Z',
              items: [
                {
                  id: 'qi-1',
                  line_number: 1,
                  product_id: 'prod-1',
                  vps_sku: 'VPS-HD-001',
                  product_description: 'Hammered Brass Vase',
                  material: 'Brass',
                  dimensions: '30cm',
                  quoted_quantity: 250,
                  moq: 100,
                  unit_price: 16.5,
                  currency: 'USD',
                  lead_time: '35 days',
                  remarks: null,
                  buyer_decision: 'Pending',
                  buyer_confirmed_quantity: null,
                  buyer_comment: null,
                },
              ],
            },
          ],
        });
      }
      if (url.endsWith('/quotations/quot-1/respond') && method === 'POST') {
        return jsonOk({ message: 'Quotation response recorded', status: 'Accepted' }, 201);
      }
      if (url.endsWith('/orders/my')) {
        return jsonOk([
          {
            id: 'ord-1',
            order_number: 'ORD-2026-0001',
            buyer_po_reference: 'PO-NL-77',
            quotation_number: 'QUOT-2026-0001',
            order_date: '2026-05-04',
            production_deadline: '2026-06-20',
            delivery_destination: 'Hamburg, Germany',
            incoterms: 'FOB Mundra',
            payment_terms: '30% Advance',
            currency: 'USD',
            status: 'In Production',
            created_at: '2026-05-04T00:00:00Z',
          },
        ]);
      }
      if (url.endsWith('/orders/my/ord-1')) {
        return jsonOk({
          id: 'ord-1',
          order_number: 'ORD-2026-0001',
          buyer_po_reference: 'PO-NL-77',
          quotation_number: 'QUOT-2026-0001',
          rfq_number: 'RFQ-2026-0001',
          order_date: '2026-05-04',
          production_deadline: '2026-06-20',
          delivery_destination: 'Hamburg, Germany',
          incoterms: 'FOB Mundra',
          payment_terms: '30% Advance',
          order_remarks: 'Standard master carton',
          currency: 'USD',
          status: 'In Production',
          created_at: '2026-05-04T00:00:00Z',
          items: [
            {
              id: 'oi-1',
              product_id: 'prod-1',
              vps_sku: 'VPS-HD-001',
              product_description: 'Hammered Brass Vase',
              confirmed_quantity: 250,
              confirmed_unit_price: 16.5,
              currency: 'USD',
            },
          ],
          milestones: [
            {
              id: 'ms-1',
              status: 'In Production',
              title: 'Tooling & Metal Spinning Started',
              notes: 'Batch 1 underway',
              created_at: '2026-05-06T00:00:00Z',
            },
          ],
          documents: [],
        });
      }
      if (url.endsWith('/buyers/me/saved-products')) return jsonOk([]);
      return jsonOk({});
    });

    renderPortal();

    expect(await screen.findByText('Nordic Living GmbH')).toBeInTheDocument();
    expect(screen.getByText(/1 awaiting review/i)).toBeInTheDocument();

    // Open quotation review & submit line-item approval
    fireEvent.click(screen.getByRole('button', { name: /^Review$/i }));
    expect(await screen.findByText('Hammered Brass Vase')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Submit Line-Item Response/i }));
    expect(
      await screen.findByText(/Response recorded\. Quotation status updated to "Accepted"/i),
    ).toBeInTheDocument();

    // Track confirmed order milestones
    fireEvent.click(screen.getByRole('button', { name: /^Orders$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Track Milestones/i }));
    expect(await screen.findByText('Tooling & Metal Spinning Started')).toBeInTheDocument();

    // Update company profile
    fireEvent.click(screen.getByRole('button', { name: /Company Profile/i }));
    fireEvent.change(await screen.findByLabelText(/Company Name/i), {
      target: { value: 'Nordic Living International GmbH' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Company Profile/i }));
    expect(await screen.findByText(/Company profile saved\./i)).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalled();
  });
});
