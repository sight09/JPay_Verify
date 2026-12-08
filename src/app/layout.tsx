import type { Metadata } from 'next';
import './globals.css';
import { SidebarShell } from '@/components/sidebar-shell';

export const metadata: Metadata = {
  title: 'JPay Verify | Verify the Payment. Release with Confidence.',
  description:
    'QR-based campus payment verification platform built for Jimma University using Open Payments, GNAP, and Interledger.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f6f8fa] font-sans text-slate-900 antialiased">
        <SidebarShell>{children}</SidebarShell>
      </body>
    </html>
  );
}
