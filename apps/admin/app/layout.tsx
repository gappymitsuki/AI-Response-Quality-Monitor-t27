import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Gappy Admin - AI Quality Monitor',
  description: 'Monitor AI response quality, user satisfaction, and experiment performance',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
