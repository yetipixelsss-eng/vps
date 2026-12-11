import type { Metadata } from 'next';
import { Footer } from '@/components/Footer';
import { Navbar } from '@/components/Navbar';
import { RfqBasketDrawer } from '@/components/RfqBasketDrawer';
import { AuthProvider } from '@/context/AuthContext';
import { RfqBasketProvider } from '@/context/RfqBasketContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'Variant Products Sourcing Inc. | India B2B Sourcing & Procurement Platform',
  description:
    'International B2B sourcing, product development, RFQ, quotation, and order management platform connecting global buyers with Indian manufacturing clusters.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col font-sans antialiased">
        <AuthProvider>
          <RfqBasketProvider>
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer />
            <RfqBasketDrawer />
          </RfqBasketProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
