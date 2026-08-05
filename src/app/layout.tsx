import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { PwaRegister } from "@/components/providers/PwaRegister";

export const metadata: Metadata = {
  title: "FileVerse — Global Digital Products Marketplace",
  description:
    "FileVerse is a premium global marketplace for digital products: templates, prompts, ebooks, code kits, courses, and more. Sell and buy securely with Stripe Connect, affiliate programs, and trust & safety built in.",
  keywords: [
    "digital marketplace",
    "sell digital products",
    "buy templates",
    "AI prompts",
    "Notion templates",
    "SaaS starter kits",
    "FileVerse",
  ],
  authors: [{ name: "FileVerse" }],
  openGraph: {
    title: "FileVerse — Global Digital Products Marketplace",
    description: "Buy and sell premium digital products with built-in Stripe Connect, affiliate program, and trust & safety.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "FileVerse — Global Digital Products Marketplace",
    description: "Buy and sell premium digital products securely.",
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "FileVerse",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0a1a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="dark theme-purple-dark">
      <head>
        {/* Apply the saved theme BEFORE first paint to avoid a flash of the wrong theme */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var themes = ['theme-purple-dark','theme-rose-dark','theme-green-dark','theme-amber-dark','theme-light','theme-green-light'];
                var t = localStorage.getItem('fv-theme');
                if (!t || themes.indexOf(t) === -1) t = 'theme-purple-dark';
                var c = document.documentElement.classList;
                themes.forEach(function(x){ c.remove(x) });
                c.add(t);
                if (t === 'theme-light' || t === 'theme-green-light') { c.remove('dark') } else { c.add('dark') }
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body
        className="antialiased bg-background text-foreground min-h-screen"
      >
        {children}
        <Toaster />
        <PwaRegister />
      </body>
    </html>
  );
}
