import "./globals.css";
import { LanguageProvider } from "../context/LanguageContext";
import { CurrencyProvider } from "../context/CurrencyContext";

export const metadata = {
  metadataBase: new URL('https://optom-elektro.uz'),
  title: "OPTOM ELEKTRO — Elektr jihozlari va avtomatlarning ulgurji savdo markazi",
  description: "Toshkent va O'zbekiston bo'ylab LUX VOLT, ELEBOX va GIP avtomat uzgichlari, faza o'tkazgichlar, shchitlar, kuchlanish relelari va barcha turdagi elektr mahsulotlari ulgurji (optom) va arzon narxlarda.",
  alternates: {
    canonical: '/'
  },
  openGraph: {
    type: 'website',
    url: 'https://optom-elektro.uz',
    siteName: 'OPTOM elektro',
    title: "OPTOM ELEKTRO — Elektr jihozlari ulgurji savdo markazi",
    description: "LUX VOLT, ELEBOX va GIP mahsulotlari Toshkent va O'zbekiston bo'ylab ulgurji va chakana narxlarda.",
    images: ['/images/logo.png']
  },
  icons: {
    icon: "/images/logo.png"
  }
};

export default function RootLayout({ children }) {
  return (
    <html lang="uz" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-full flex flex-col font-sans bg-slate-50 text-slate-800">
        <LanguageProvider>
          <CurrencyProvider>
            {children}
          </CurrencyProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
