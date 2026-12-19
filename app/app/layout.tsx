import type { Metadata } from "next";
import { Barlow_Semi_Condensed, IBM_Plex_Sans } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { Providers } from "./providers";

const plex = IBM_Plex_Sans({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600"], variable: "--font-plex" });
const barlow = Barlow_Semi_Condensed({ subsets: ["latin", "latin-ext"], weight: ["600"], variable: "--font-barlow" });

export const metadata: Metadata = {
  title: "GeoSnap",
  description: "Kafe ve restoranların Wi-Fi şifresi ve priz yerleri, fotoğrafla kanıtlanmış. Kanıt getiren MON kazanır.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" className={`h-full antialiased ${plex.variable} ${barlow.variable}`}>
      <body className="h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
