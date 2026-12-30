import type { Metadata, Viewport } from "next";
import { Dela_Gothic_One, Onest } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { PwaRegister } from "@/components/providers/PwaRegister";

const display = Dela_Gothic_One({ weight: "400", subsets: ["latin"], variable: "--font-display" });
const body = Onest({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "FileVerse — Global Digital Products Marketplace",
  description:
    "FileVerse is a marketplace for digital products: templates, prompts, ebooks, code kits and more. Open a store, sell your files, and give buyers a receipt, a license and a private download link.",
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
  themeColor: "#a5daf0",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${body.variable}`}>
      <head>
        {/* Apply the saved theme BEFORE first paint to avoid a flash of the wrong theme */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                if (localStorage.getItem('fv-theme') === 'night') document.documentElement.classList.add('theme-night', 'dark');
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
