import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const bodyFont = Geist({
  subsets: ["latin"],
  variable: "--font-body-loaded",
});

const metaFont = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-meta-loaded",
});

const siteUrl = "https://zoyayin.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Zoya Yin — Portfolio",
    template: "%s | Zoya Yin",
  },
  description:
    "Architecture, Spatial Design, Digital Practice and Visual Work by Zoya Yin.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "Zoya Yin Portfolio",
    title: "Zoya Yin — Portfolio",
    description:
      "Architecture, Spatial Design, Digital Practice and Visual Work by Zoya Yin.",
    images: [{ url: "/house/concept.png", alt: "Zoya Yin — A House of Work" }],
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      className={`${bodyFont.variable} ${metaFont.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}