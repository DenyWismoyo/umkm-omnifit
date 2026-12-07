"use client";

import React, { createContext, useContext, useEffect, useMemo } from "react";
import { ResolvedBrandConfig } from "@/types";
import { getEnvWhiteLabelBrand } from "@/lib/whitelabelConfig";
import { useAuth } from "@/context/AuthContext";

const BrandContext = createContext<ResolvedBrandConfig>(getEnvWhiteLabelBrand());

export function BrandProvider({
  initialBrand,
  children,
}: {
  initialBrand: ResolvedBrandConfig;
  children: React.ReactNode;
}) {
  const { shopProfile } = useAuth();

  const mergedBrand = useMemo<ResolvedBrandConfig>(() => {
    // Jika berada di Custom Domain (Model A) atau Dedicated (Model B),
    // pertahankan identitas domain, lalu sinkronkan logo/warna terbaru dari shopProfile saat login.
    const isOwnerWhiteLabel = Boolean(shopProfile?.whiteLabelMode || shopProfile?.hideWatermark);

    if (initialBrand.mode === "custom_domain" || initialBrand.mode === "dedicated") {
      return {
        ...initialBrand,
        appName: shopProfile?.shopName?.trim() || initialBrand.appName,
        shortName: (shopProfile?.shopName?.trim() || initialBrand.shortName).slice(0, 14),
        tagline: shopProfile?.tagline?.trim() || initialBrand.tagline,
        primaryColor: shopProfile?.brandColorPrimary || initialBrand.primaryColor,
        secondaryColor: shopProfile?.brandColorSecondary || initialBrand.secondaryColor,
        logoUrl: shopProfile?.logoUrl || initialBrand.logoUrl,
        bannerUrl: shopProfile?.bannerUrl || initialBrand.bannerUrl,
        storeCode: shopProfile?.storeCode || initialBrand.storeCode,
      };
    }

    // Di SaaS default, jika owner mengaktifkan White-Label Dashboard, terapkan warna & logo ke shell aplikasi
    if (shopProfile && isOwnerWhiteLabel) {
      return {
        ...initialBrand,
        isWhiteLabel: true,
        hidePlatformBranding: Boolean(shopProfile.whiteLabelMode),
        appName: shopProfile.shopName || initialBrand.appName,
        shortName: (shopProfile.shopName || initialBrand.shortName).slice(0, 14),
        primaryColor: shopProfile.brandColorPrimary || initialBrand.primaryColor,
        secondaryColor: shopProfile.brandColorSecondary || initialBrand.secondaryColor,
        logoUrl: shopProfile.logoUrl || initialBrand.logoUrl,
        bannerUrl: shopProfile.bannerUrl || initialBrand.bannerUrl,
        storeCode: shopProfile.storeCode || initialBrand.storeCode,
      };
    }

    return initialBrand;
  }, [initialBrand, shopProfile]);

  // Sinkronkan CSS variables warna brand secara dinamis ke root HTML
  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (mergedBrand.primaryColor) {
      root.style.setProperty("--primary", mergedBrand.primaryColor);
      root.style.setProperty("--ring", mergedBrand.primaryColor);
      root.style.setProperty("--brand-primary", mergedBrand.primaryColor);
    }
    if (mergedBrand.secondaryColor) {
      root.style.setProperty("--brand-secondary", mergedBrand.secondaryColor);
    }
    if (mergedBrand.isWhiteLabel) {
      root.setAttribute("data-whitelabel", mergedBrand.mode);
    } else {
      root.removeAttribute("data-whitelabel");
    }
  }, [mergedBrand]);

  return <BrandContext.Provider value={mergedBrand}>{children}</BrandContext.Provider>;
}

export function useBrand(): ResolvedBrandConfig {
  return useContext(BrandContext);
}
