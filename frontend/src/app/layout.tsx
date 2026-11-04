import type { Metadata } from "next";
import { Fira_Sans } from "next/font/google";
import localFont from "next/font/local";
import "@/styles/tokens.css";
import "@/styles/motion.css";
import "./globals.css";

// next/font downloads Fira Sans at build time and serves it from this app, so the browser never
// calls Google (D-43, D-64). The CSS variables feed --tl-font-sans and --tl-font-title in tokens.css.
const firaSans = Fira_Sans({
  variable: "--font-fira-sans",
  subsets: ["latin"],
  weight: ["400", "600"],
});

// Bricolage Grotesque 600, page titles (h1) only (D-73). The design's own Latin file, so the titles
// match the cut the design was checked with; its SIL OFL licence sits beside it in src/fonts/.
// The unicode-range is the one in docs/design/tokens/fonts.css.
const bricolageGrotesque = localFont({
  variable: "--font-bricolage-grotesque",
  src: "../fonts/bricolage-grotesque-600-latin.woff2",
  weight: "600",
  style: "normal",
  display: "swap",
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});

export const metadata: Metadata = {
  title: "TalentLens",
  description: "AI candidate evaluation workspace",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${firaSans.variable} ${bricolageGrotesque.variable}`}>
      <body>{children}</body>
    </html>
  );
}
