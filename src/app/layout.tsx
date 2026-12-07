import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { BrandProvider } from "@/context/BrandContext";
import { ConfirmProvider } from "@/context/ConfirmContext";
import { PwaProvider } from "@/components/common/PwaInstallPrompt";
import { NavigationProgressBar } from "@/components/common/NavigationProgressBar";
import { Toaster } from "sonner";
import { resolveTenantByHost } from "@/lib/tenantDomainServer";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

async function getRequestBrand() {
  const hdrs = await headers();
  const host = hdrs.get("x-forwarded-host") || hdrs.get("host");
  return resolveTenantByHost(host);
}

export async function generateViewport(): Promise<Viewport> {
  const brand = await getRequestBrand();
  return {
    themeColor: brand.primaryColor || "#059669",
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getRequestBrand();

  const defaultOgImage =
    "https://firebasestorage.googleapis.com/v0/b/omnifit-system.firebasestorage.app/o/public%2Fog-image.jpg?alt=media";
  const ogImage = brand.isWhiteLabel
    ? brand.bannerUrl || brand.logoUrl || defaultOgImage
    : defaultOgImage;

  const titleDefault = brand.isWhiteLabel
    ? `${brand.appName} — ${brand.tagline}`
    : "POS UMKM Pro - Aplikasi Kasir Online & Manajemen Usaha Multi-Industri";

  const description = brand.isWhiteLabel
    ? `${brand.appName}: ${brand.tagline}`
    : "Aplikasi POS Kasir Online Modern Multi-Industri untuk UMKM Indonesia: F&B Resto, Kedai Kopi & Cafe, Retail Minimarket, Salon/Barbershop, dan Laundry Kiloan. Dilengkapi manajemen stok, kalkulator HPP resep, kasbon pelanggan, struk QRIS & printer thermal.";

  let metadataBaseUrl: URL;
  try {
    metadataBaseUrl = new URL(brand.appUrl || "https://umkm.omnifit.cloud");
  } catch {
    metadataBaseUrl = new URL("https://umkm.omnifit.cloud");
  }

  return {
    metadataBase: metadataBaseUrl,
    title: {
      default: titleDefault,
      template: `%s | ${brand.appName}`,
    },
    description,
    authors: [{ name: brand.companyName, url: brand.appUrl }],
    creator: brand.companyName,
    publisher: brand.companyName,
    applicationName: brand.appName,
    alternates: {
      canonical: brand.appUrl,
    },
    openGraph: {
      type: "website",
      locale: "id_ID",
      url: brand.appUrl,
      title: titleDefault,
      description,
      siteName: brand.appName,
      images: [
        {
          url: ogImage,
          secureUrl: ogImage,
          width: 1200,
          height: 630,
          alt: `${brand.appName} Preview`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: titleDefault,
      description,
      images: [ogImage],
    },
    robots: brand.isWhiteLabel
      ? { index: true, follow: true }
      : {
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
    manifest: "/api/manifest",
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: brand.shortName,
    },
    icons: {
      icon: brand.faviconUrl || brand.logoUrl || "/icons/icon-192x192.svg",
      apple: brand.faviconUrl || brand.logoUrl || "/icons/icon-192x192.svg",
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const brand = await getRequestBrand();

  const jsonLd = !brand.isWhiteLabel
    ? {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "POS UMKM Pro",
        operatingSystem: "Web, Android, iOS, Windows, macOS",
        applicationCategory: "BusinessApplication",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "IDR",
          description: "Trial 30 Hari Akses Fitur PRO Penuh",
        },
        aggregateRating: {
          "@type": "AggregateRating",
          ratingValue: "4.9",
          ratingCount: "128",
        },
        description:
          "Aplikasi POS Kasir Online & Manajemen Usaha Multi-Industri untuk F&B, Coffee Shop, Retail, Salon, dan Laundry.",
        url: "https://umkm.omnifit.cloud",
      }
    : null;

  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      style={
        brand.primaryColor
          ? ({
              "--primary": brand.primaryColor,
              "--ring": brand.primaryColor,
              "--brand-primary": brand.primaryColor,
              "--brand-secondary": brand.secondaryColor || brand.primaryColor,
            } as React.CSSProperties)
          : undefined
      }
    >
      <head>
        {jsonLd && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
          />
        )}
      </head>
      <body className="min-h-dvh flex flex-col bg-slate-50 text-slate-900 selection:bg-emerald-500 selection:text-white">
        <NavigationProgressBar />
        <AuthProvider>
          <BrandProvider initialBrand={brand}>
            <ConfirmProvider>
              <PwaProvider>
                {children}
                <Toaster
                  position="top-center"
                  offset={64}
                  richColors
                  closeButton
                  toastOptions={{
                    className: "rounded-xl shadow-lg text-xs sm:text-sm font-medium",
                  }}
                />
              </PwaProvider>
            </ConfirmProvider>
          </BrandProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
