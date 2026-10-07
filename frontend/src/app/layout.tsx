import type { Metadata } from "next";
import { Cormorant_Garamond, Source_Sans_3 } from "next/font/google";
import "@/styles/tokens.css";
import "@/styles/motion.css";
import "./globals.css";

// next/font downloads the fonts at build time and serves them from this app, so the browser
// never calls Google. The CSS variables feed --tl-font-serif and --tl-font-sans in tokens.css.
const cormorantGaramond = Cormorant_Garamond({
  variable: "--font-cormorant-garamond",
  subsets: ["latin"],
  weight: ["500", "600"],
});

const sourceSans3 = Source_Sans_3({
  variable: "--font-source-sans-3",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TalentLens",
  description: "AI candidate evaluation workspace",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${cormorantGaramond.variable} ${sourceSans3.variable}`}>
      <body>{children}</body>
    </html>
  );
}
