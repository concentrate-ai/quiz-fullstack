import './globals.css';
import type { Metadata } from 'next';
import { AuthProvider } from '@/components/auth-provider';

export const metadata: Metadata = {
  title: 'Concentrate School Portal',
  description: 'A Canvas-style school portal for admins, teachers and students',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // Browser extensions (Bitdefender, Grammarly, etc.) inject attributes such
    // as `bis_register`/`__processed_*` into <html>/<body> before React
    // hydrates. suppressHydrationWarning ignores those one-level attribute
    // diffs so they don't surface as hydration errors.
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen antialiased" suppressHydrationWarning>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
