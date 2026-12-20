import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const inter = localFont({
  src: "../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "../../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
  variable: "--font-jetbrains-mono",
  weight: "100 800",
  display: "swap",
});

export const metadata: Metadata = {
  applicationName: "ChronoGraph",
  title: {
    default: "ChronoGraph — Temporal GraphRAG for Enterprise Forensics",
    template: "%s | ChronoGraph",
  },
  description:
    "Temporal GraphRAG platform for enterprise forensic investigations. Trace entities, events, and causal timelines with verifiable graph evidence.",
  keywords: [
    "ChronoGraph",
    "Temporal GraphRAG",
    "Enterprise Forensics",
    "Knowledge Graph",
    "Causal Timeline",
    "Neo4j",
  ],
  openGraph: {
    title: "ChronoGraph — Temporal GraphRAG for Enterprise Forensics",
    description:
      "Reconstruct causal timelines, entity relationships, and verifiable evidence across enterprise forensic investigations.",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-canvas font-sans text-ink">
        {children}
      </body>
    </html>
  );
}
