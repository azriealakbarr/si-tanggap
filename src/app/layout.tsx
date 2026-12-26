import type { Metadata } from "next";
import localFont from "next/font/local";
import { BOOT_SCRIPT } from "@/components/theme/theme-boot";
import "./globals.css";

/*
 * Fonts are self-hosted from @fontsource-variable (OFL-1.1) instead of
 * next/font/google, so builds never depend on fonts.googleapis.com.
 */
const darkerGrotesque = localFont({
  src: "../../node_modules/@fontsource-variable/darker-grotesque/files/darker-grotesque-latin-wght-normal.woff2",
  weight: "300 900",
  variable: "--font-darker-grotesque",
  display: "swap",
  // Small x-height: scale up so text-* sizes match the body face.
  declarations: [{ prop: "size-adjust", value: "118%" }],
});

const golosText = localFont({
  src: "../../node_modules/@fontsource-variable/golos-text/files/golos-text-latin-wght-normal.woff2",
  weight: "400 900",
  variable: "--font-golos-text",
  display: "swap",
});

const sometypeMono = localFont({
  src: "../../node_modules/@fontsource-variable/sometype-mono/files/sometype-mono-latin-wght-normal.woff2",
  weight: "400 700",
  variable: "--font-sometype-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SI-TANGGAP | Civic Energy Crisis Governance & Adaptive Quota System",
  description:
    "AI-driven early warning, Edge-AI ANPR anti-hoarding lock, and inter-agency SLA governance for equitable fuel distribution in Jember Regency.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${darkerGrotesque.variable} ${golosText.variable} ${sometypeMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
