import type { Metadata } from "next";
import { Bricolage_Grotesque, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import StructuredData from "./StructuredData";

const display = Bricolage_Grotesque({ variable: "--ff-display", subsets: ["latin"], weight: ["700", "800"] });
const body = Inter({ variable: "--ff-body", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--ff-label", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "Built-In Growth | Zane Priddle",
  description:
    "Show me the job that eats your week and I’ll build the system that does it. Start with a free website and workflow review.",
  applicationName: "Zane Priddle",
  authors: [{ name: "Zane Priddle", url: "https://zanepriddle.com" }],
  creator: "Zane Priddle",
  publisher: "Zane Priddle",
  metadataBase: new URL("https://zanepriddle.com"),
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_AU",
    url: "https://zanepriddle.com",
    title: "Built-In Growth | Zane Priddle",
    description:
      "Show me the job that eats your week and I’ll build the system that does it. Start with a free website and workflow review.",
    siteName: "Zane Priddle",
  },
  twitter: {
    card: "summary",
    title: "Built-In Growth | Zane Priddle",
    description:
      "Show me the job that eats your week and I’ll build the system that does it. Start with a free website and workflow review.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  ...(process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION && {
    verification: {
      google: process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION,
    },
  }),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <StructuredData />
      </head>
      <body
        className={`${display.variable} ${body.variable} ${mono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
