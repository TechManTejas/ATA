import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import { AuthProvider } from "@/lib/auth-context";
import { ApiKeyBanner } from "@/components/layout/api-key-banner";
import { ConfirmProvider } from "@/components/ui/confirm-dialog";
import { ThemeProvider, themeInitScript } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "A.T.A. — Awaaz. Tathya. Adhikar.",
  description:
    "Speak your legal problem in any Indian language. A.T.A. asks the right questions and answers with the Constitution, statutes and official sources.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F7F6" },
    { media: "(prefers-color-scheme: dark)", color: "#0E0E0E" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        className={`${GeistSans.variable} ${GeistMono.variable} font-sans antialiased`}
        style={
          {
            "--font-display": '"Space Grotesk", "Segoe UI", sans-serif',
            "--font-body": '"Space Grotesk", "Segoe UI", sans-serif',
            "--font-mono": "var(--font-geist-mono), ui-monospace, monospace",
          } as React.CSSProperties
        }
      >
        <ThemeProvider>
          <AuthProvider>
            <ConfirmProvider>
              <div className="flex h-[100dvh] flex-col overflow-hidden">
                <ApiKeyBanner />
                {/* overflow-y-auto so marketing/home can scroll; app shell still uses h-full */}
                <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">{children}</div>
              </div>
            </ConfirmProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
