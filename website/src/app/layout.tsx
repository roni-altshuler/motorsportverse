import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

import { CommandPaletteProvider } from "@/components/CommandPaletteProvider";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";

import "./globals.css";
import "./race-hub.css";

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#060910",
};

// Fonts are VENDORED, not fetched.
//
// `next/font/google` downloads the font files at BUILD time, so every
// production build depended on fonts.googleapis.com being reachable and a blip
// there failed it outright ("Error while requesting resource"). That is a
// network dependency inside a build that otherwise has none — this repo ships a
// fully static export from committed JSON, and the fonts were the one thing
// still phoning out. The files now live beside this layout and the build is
// hermetic.
//
// Same families, same weights, same latin subset as before. To change a weight,
// add the .woff2 under ./fonts/ and list it here — do not reintroduce the
// google import.
const saira = localFont({
  src: [
    {
      path: "./fonts/SairaCondensed-500.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "./fonts/SairaCondensed-600.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "./fonts/SairaCondensed-700.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-saira",
  display: "swap",
});
const inter = localFont({
  src: [
    { path: "./fonts/Inter-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/Inter-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/Inter-600.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-inter",
  display: "swap",
});
const jetbrains = localFont({
  src: [
    { path: "./fonts/JetBrainsMono-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/JetBrainsMono-500.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://roni-altshuler.github.io/motorsportverse/"),
  title: "MotorsportVerse — Race results, standings and AI forecasts",
  description:
    "Explore past seasons, compare drivers, and follow the racing calendar and published AI forecasts across motorsport.",
  openGraph: {
    title: "MotorsportVerse — Race results, standings and AI forecasts",
    description:
      "Compare drivers, explore racing history and review the results behind published AI forecasts.",
    images: ["brand/motorsportverse-logo.png"],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    images: ["brand/motorsportverse-logo.png"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${saira.variable} ${inter.variable} ${jetbrains.variable}`}
    >
      <body>
        <Navbar />
        <main className="relative z-[1] min-h-[70vh]">{children}</main>
        <Footer />
        <CommandPaletteProvider />
      </body>
    </html>
  );
}
