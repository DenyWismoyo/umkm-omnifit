"use client";

import React, { createContext, useContext, useEffect, useState, useMemo, useCallback, useRef } from "react";
import {
  User,
  ConfirmationResult,
  RecaptchaVerifier,
  signInWithPopup,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithPhoneNumber,
  updateProfile,
  signOut as firebaseSignOut,
  onAuthStateChanged,
} from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";
import {
  extractPhoneFromSyntheticEmail,
  formatPhoneDisplayLocal,
  formatPhoneToE164,
  isSyntheticPhoneEmail,
  isValidIdPhone,
  phoneToSyntheticEmail,
} from "@/lib/phoneAuthHelper";
import {
  getShopProfile,
  saveShopProfile,
  seedDefaultCategoriesIfEmpty,
  getCashiers,
  getCashierById,
  seedDefaultCashierIfEmpty,
  generateStoreCodeForOwner,
  verifyCashierLoginByStoreCode,
  getUserSubscription,
  getOutlets,
  applyOnboardingSetup,
  OnboardingApplyResult,
} from "@/services/firestore";
import { getDeviceIdentity, persistInstallId } from "@/lib/deviceFingerprint";
import {
  ShopProfile,
  Cashier,
  Outlet,
  UserRole,
  UserSubscription,
  IndustryPack,
  SubscriptionTier,
  OnboardingSetupOptions,
  TrialBlockReason,
} from "@/types";
import { UpgradeProModal } from "@/components/subscription/UpgradeProModal";
import { TrialWelcomeModal } from "@/components/subscription/TrialWelcomeModal";

interface AuthContextType {
  user: User | null;
  storeOwnerUid: string; // Active database UID (Owner's UID)
  shopProfile: ShopProfile | null;
  cashiers: Cashier[];
  outlets: Outlet[];
  activeOutletId: string;
  setActiveOutletId: (outletId: string) => void;
  refreshOutlets: () => Promise<void>;
  activeCashier: Cashier | null;
  activeRole: UserRole;
  systemRole: "owner" | "super_admin";
  isSuperAdmin: boolean;
  activeIndustry: IndustryPack;
  activeTier: SubscriptionTier;
  isAnonymousCashier: boolean;
  isEmailUnverified: boolean;
  loading: boolean;
  subscription: UserSubscription | null;
  isPro: boolean;
  isTrialActive: boolean;
  isTrialBlocked: boolean;
  trialBlockReason?: TrialBlockReason;
  trialBlockedHintEmail?: string;
  trialDaysLeft: number;
  isUpgradeModalOpen: boolean;
  openUpgradeModal: () => void;
  closeUpgradeModal: () => void;
  refreshSubscription: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  registerWithPhonePassword: (
    phone: string,
    password: string,
    displayName?: string
  ) => Promise<void>;
  signInWithPhonePassword: (phone: string, password: string) => Promise<void>;
  registerWithEmailPassword: (
    email: string,
    password: string,
    displayName?: string
  ) => Promise<void>;
  signInWithEmailPassword: (email: string, password: string) => Promise<void>;
  sendResetPasswordEmail: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  verifyOwnerPin: (pin: string) => Promise<{ valid: boolean; error?: string }>;
  sendPhoneOtp: (phone: string, recaptchaContainerId: string) => Promise<ConfirmationResult>;
  confirmPhoneOtp: (
    confirmationResult: ConfirmationResult,
    otpCode: string,
    displayName?: string
  ) => Promise<void>;
  loginWithStoreCodeAndPin: (
    storeCode: string,
    pin: string
  ) => Promise<{ success: boolean; message: string }>;
  generateNewStoreCode: (customCode?: string) => Promise<string>;
  signOut: () => Promise<void>;
  refreshShopProfile: () => Promise<void>;
  refreshCashiers: () => Promise<void>;
  completeOnboarding: (
    industry: IndustryPack,
    profileData?: Partial<ShopProfile>,
    setupOptions?: OnboardingSetupOptions
  ) => Promise<{
    storeCode: string;
    setupResult: OnboardingApplyResult;
    subscription: UserSubscription | null;
  }>;
  loginCashierWithPin: (pin: string, cashierId?: string) => Promise<boolean>;
  logoutCashier: () => void;
  switchRoleToOwner: (ownerPin?: string) => Promise<{ success: boolean; message?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [targetStoreOwnerUid, setTargetStoreOwnerUid] = useState<string | null>(null);
  const [shopProfile, setShopProfile] = useState<ShopProfile | null>(null);
  const [cashiers, setCashiers] = useState<Cashier[]>([]);
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [activeOutletId, setActiveOutletIdState] = useState<string>("default");
  const [activeCashier, setActiveCashier] = useState<Cashier | null>(null);
  const [activeRole, setActiveRole] = useState<UserRole>("owner");
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [isAnonymousCashier, setIsAnonymousCashier] = useState(false);
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // Verifikasi & promosi otomatis hak akses super_admin (via server /api/auth/role + custom claims)
  useEffect(() => {
    let cancelled = false;
    if (!user || user.isAnonymous || isAnonymousCashier) {
      setIsSuperAdmin(false);
      return;
    }

    const verifyRole = async () => {
      try {
        const tokenResult = await user.getIdTokenResult();
        if (tokenResult.claims?.isCashierSession === true) {
          if (!cancelled) setIsSuperAdmin(false);
          return;
        }
        const claimIsSuperAdmin =
          tokenResult.claims?.role === "super_admin" ||
          tokenResult.claims?.superAdmin === true;

        if (claimIsSuperAdmin || shopProfile?.systemRole === "super_admin") {
          if (!cancelled) setIsSuperAdmin(true);
        }

        const res = await fetch("/api/auth/role", {
          headers: { Authorization: `Bearer ${tokenResult.token}` },
        });
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled) {
          const nextIsSuperAdmin = Boolean(json?.isSuperAdmin);
          setIsSuperAdmin(nextIsSuperAdmin);
          if (nextIsSuperAdmin && !claimIsSuperAdmin) {
            // Refresh token agar custom claim super_admin langsung aktif di sesi saat ini
            user.getIdToken(true).catch(() => {});
          }
        }
      } catch {
        // Fallback aman: gunakan claim token / Firestore systemRole jika jaringan lambat
      }
    };

    void verifyRole();
    return () => {
      cancelled = true;
    };
  }, [user, shopProfile?.systemRole]);

  // Ref untuk mencegah race condition & double fetch saat login/restore sesi
  const syncingUserRef = useRef<string | null>(null);

  // Effective Owner UID for scoping Firestore queries
  const storeOwnerUid =
    (isAnonymousCashier || activeRole === "cashier" || activeRole === "supervisor") &&
    targetStoreOwnerUid
      ? targetStoreOwnerUid
      : user?.uid || "";

  const setActiveOutletId = useCallback(
    (outletId: string) => {
      // Kasir yang terikat ke 1 cabang tertentu tidak boleh pindah cabang
      if (isAnonymousCashier && activeCashier?.outletId && activeCashier.outletId !== "default") {
        return;
      }
      const nextId = outletId || "default";
      setActiveOutletIdState(nextId);
      if (storeOwnerUid && typeof window !== "undefined") {
        localStorage.setItem(`pos_active_outlet_${storeOwnerUid}`, nextId);
      }
    },
    [isAnonymousCashier, activeCashier?.outletId, storeOwnerUid]
  );

  const refreshOutlets = useCallback(async () => {
    if (!storeOwnerUid) return;
    try {
      const list = await getOutlets(storeOwnerUid);
      setOutlets(list);
    } catch {
      // non-blocking
    }
  }, [storeOwnerUid]);

  // Muat daftar cabang (Multi-Outlet) saat storeOwnerUid berubah
  useEffect(() => {
    if (!storeOwnerUid) {
      setOutlets([]);
      setActiveOutletIdState("default");
      return;
    }
    void refreshOutlets();
    if (typeof window !== "undefined") {
      const savedOutlet = localStorage.getItem(`pos_active_outlet_${storeOwnerUid}`);
      if (savedOutlet) setActiveOutletIdState(savedOutlet);
    }
  }, [storeOwnerUid, refreshOutlets]);

  // Helper murni untuk menghitung status trial/tier dari objek subscription tanpa bergantung stale closure
  const deriveSubscriptionFlags = useCallback((sub: UserSubscription | null) => {
    if (!sub) {
      return {
        isTrial: false,
        isActive: false,
        tier: "basic" as SubscriptionTier,
        trialEndsAtMs: 0,
      };
    }
    const trialEndsAtMs = sub.trialEndsAt ? new Date(sub.trialEndsAt).getTime() : 0;
    const isTrial = sub.status === "trial" && (trialEndsAtMs === 0 || trialEndsAtMs > Date.now());
    const validEndMs = sub.validUntil
      ? new Date(sub.validUntil).getTime()
      : sub.currentPeriodEnd
      ? new Date(sub.currentPeriodEnd).getTime()
      : 0;
    const isPaidActive =
      sub.status === "active" && (Boolean(sub.isLifetime) || validEndMs === 0 || validEndMs > Date.now());
    const isActive = isPaidActive || isTrial;
    const tier: SubscriptionTier = isTrial
      ? "pro"
      : isPaidActive
      ? sub.tier || "pro"
      : "basic";

    return { isTrial, isActive, tier, trialEndsAtMs };
  }, []);

  // Subscription Calculations
  const isTrialActive = useMemo(() => {
    return deriveSubscriptionFlags(subscription).isTrial;
  }, [subscription, deriveSubscriptionFlags]);

  const isPro = useMemo(() => {
    const flags = deriveSubscriptionFlags(subscription);
    return flags.isTrial || (flags.isActive && flags.tier !== "basic");
  }, [subscription, deriveSubscriptionFlags]);

  const isTrialBlocked = useMemo(() => {
    return Boolean(subscription?.trialBlocked) && subscription?.status !== "active";
  }, [subscription]);

  const trialBlockReason = subscription?.trialBlockReason;
  const trialBlockedHintEmail = subscription?.trialBlockedHintEmail;

  const trialDaysLeft = useMemo(() => {
    if (!subscription || subscription.status !== "trial" || !subscription.trialEndsAt) return 0;
    const diff = new Date(subscription.trialEndsAt).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }, [subscription]);

  const isEmailUnverified = useMemo(() => {
    if (!user || user.isAnonymous || isAnonymousCashier) return false;
    if (!user.email || isSyntheticPhoneEmail(user.email)) return false;
    const isPasswordProvider = user.providerData?.some((p) => p.providerId === "password");
    return Boolean(isPasswordProvider && !user.emailVerified);
  }, [user, isAnonymousCashier]);

  // Derived Industry & Tier (baca dari subscription lalu fallback ke shopProfile sebelum default)
  const activeIndustry: IndustryPack = useMemo(() => {
    return (subscription?.industry || shopProfile?.industry || "fnb") as IndustryPack;
  }, [subscription, shopProfile]);

  const activeTier: SubscriptionTier = useMemo(() => {
    return deriveSubscriptionFlags(subscription).tier;
  }, [subscription, deriveSubscriptionFlags]);

  // Sync Server Cookies for Next.js Middleware Routing (bebas stale closure & token override)
  const syncSessionCookie = useCallback(
    async (
      idToken?: string,
      overrideRole?: UserRole,
      overrideSub?: UserSubscription | null,
      overrideProfile?: ShopProfile | null,
      overrideUserId?: string
    ) => {
      try {
        const sub = overrideSub !== undefined ? overrideSub : subscription;
        const prof = overrideProfile !== undefined ? overrideProfile : shopProfile;
        const currentRole = overrideRole || activeRole;
        const flags = deriveSubscriptionFlags(sub);
        const subIndustry = sub?.industry || prof?.industry || "";

        // Selalu prioritaskan Firebase ID Token asli dari auth.currentUser
        const activeAuthUser = auth.currentUser || user;
        let resolvedToken = idToken;
        if (!resolvedToken && activeAuthUser) {
          try {
            resolvedToken = await activeAuthUser.getIdToken();
          } catch {
            resolvedToken = activeAuthUser.uid;
          }
        }
        const resolvedUserId =
          overrideUserId ||
          (currentRole === "cashier" && targetStoreOwnerUid ? targetStoreOwnerUid : "") ||
          storeOwnerUid ||
          activeAuthUser?.uid ||
          "";

        if (!resolvedToken || !resolvedUserId) return;

        await fetch("/api/auth/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            idToken: resolvedToken,
            userId: resolvedUserId,
            role: currentRole,
            tier: flags.tier,
            industry: subIndustry,
            isTrial: flags.isTrial,
            isActive: flags.isActive,
            trialEndsAt: flags.trialEndsAtMs || 0,
            storeCode: prof?.storeCode || "",
          }),
        });
      } catch (err) {
        console.warn("Failed to sync session cookies:", err);
      }
    },
    [activeRole, subscription, user, storeOwnerUid, targetStoreOwnerUid, shopProfile, deriveSubscriptionFlags]
  );

  // Evaluasi & aktivasi trial secara otoritatif di server (Admin SDK + 5-Layer Anti-Trial-Abuse)
  const evaluateTrialOnServer = useCallback(
    async (
      authUserObj: User | null | undefined,
      options?: { industry?: IndustryPack; phoneNumber?: string }
    ): Promise<UserSubscription | null> => {
      const targetUser = authUserObj || auth.currentUser;
      if (!targetUser || targetUser.isAnonymous) return null;

      try {
        const [idToken, identity] = await Promise.all([
          targetUser.getIdToken(),
          getDeviceIdentity(),
        ]);

        const derivedPhone =
          options?.phoneNumber ||
          formatPhoneDisplayLocal(targetUser.phoneNumber || "") ||
          extractPhoneFromSyntheticEmail(targetUser.email);

        const res = await fetch("/api/trial/evaluate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            installId: identity.installId,
            deviceHash: identity.deviceHash,
            deviceLabel: identity.deviceLabel,
            email: targetUser.email || "",
            ...(options?.industry ? { industry: options.industry } : {}),
            ...(derivedPhone ? { phoneNumber: derivedPhone } : {}),
          }),
        });

        if (res.ok) {
          const data = await res.json();
          if (data?.effectiveInstallId) {
            persistInstallId(data.effectiveInstallId).catch(() => {});
          }
          if (data?.subscription) {
            return data.subscription as UserSubscription;
          }
        }
      } catch (err) {
        console.warn("Server trial evaluation warning (fallback to read-only):", err);
      }

      return await getUserSubscription(targetUser.uid);
    },
    []
  );

  // Continuous Multi-Device Tracking: daftarkan perangkat kasir (tablet/HP terpisah) selama toko dalam masa trial
  const registerDeviceForTrial = useCallback(
    async (
      authUserObj: User | null | undefined,
      ownerUid: string,
      role: UserRole = "cashier"
    ) => {
      const targetUser = authUserObj || auth.currentUser;
      if (!targetUser || !ownerUid) return;
      try {
        const [idToken, identity] = await Promise.all([
          targetUser.getIdToken(),
          getDeviceIdentity(),
        ]);
        const res = await fetch("/api/trial/register-device", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            storeOwnerUid: ownerUid,
            installId: identity.installId,
            deviceHash: identity.deviceHash,
            deviceLabel: identity.deviceLabel,
            role,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.effectiveInstallId) {
            persistInstallId(data.effectiveInstallId).catch(() => {});
          }
        }
      } catch {
        // non-blocking background telemetry
      }
    },
    []
  );

  const fetchSubscription = async (
    uid: string,
    skipCookieSync = false,
    authUserObj?: User | null,
    isOwnerAccount = false
  ): Promise<UserSubscription | null> => {
    try {
      const sub = isOwnerAccount
        ? await evaluateTrialOnServer(authUserObj)
        : await getUserSubscription(uid);
      setSubscription(sub);
      if (!skipCookieSync) {
        await syncSessionCookie(undefined, undefined, sub, undefined, uid);
      }
      return sub;
    } catch (err) {
      console.warn("Failed loading subscription:", err);
      return null;
    }
  };

  const fetchProfileAndCashiers = async (
    ownerUid: string,
    isOwner = true,
    authUserObj?: User | null
  ): Promise<{ profile: ShopProfile | null; sub: UserSubscription | null; resolvedRole: UserRole }> => {
    let resolvedRole: UserRole = isOwner ? "owner" : "cashier";
    try {
      const effectiveUser = authUserObj || auth.currentUser || user;
      let profile = await getShopProfile(ownerUid);
      if (!profile && isOwner && effectiveUser) {
        // Inisialisasi profil toko pertama kali jika belum ada
        const syntheticPhone = extractPhoneFromSyntheticEmail(effectiveUser.email);
        const resolvedPhone =
          formatPhoneDisplayLocal(effectiveUser.phoneNumber || "") || syntheticPhone || "";
        const resolvedEmail = isSyntheticPhoneEmail(effectiveUser.email)
          ? ""
          : effectiveUser.email || "";

        const newProfile: Partial<ShopProfile> = {
          shopName: effectiveUser.displayName ? `Toko ${effectiveUser.displayName}` : "Toko Saya",
          ownerName: effectiveUser.displayName || "Pemilik Toko",
          email: resolvedEmail,
          phoneNumber: resolvedPhone,
          address: "Indonesia",
          receiptFooter: "Terima kasih atas kunjungan Anda!",
          taxPercentage: 0,
          currency: "IDR",
          paperSize: "58mm",
        };
        await saveShopProfile(ownerUid, newProfile);
        profile = await getShopProfile(ownerUid);
      }

      // Pastikan toko memiliki storeCode unik untuk login kasir
      if (profile && !profile.storeCode && isOwner) {
        const generatedCode = await generateStoreCodeForOwner(
          ownerUid,
          profile.shopName,
          profile.ownerName
        );
        profile.storeCode = generatedCode;
      }

      setShopProfile(profile);

      let sub: UserSubscription | null = null;
      if (isOwner) {
        // Inisialisasi kategori & kasir bawaan jika akun baru (idempotent)
        await Promise.all([
          seedDefaultCategoriesIfEmpty(ownerUid),
          seedDefaultCashierIfEmpty(ownerUid, profile?.ownerName),
        ]);

        // Load cashiers & evaluasi subscription otoritatif via server (anti-trial-abuse + multi-device tracking)
        const [cashierList, loadedSub] = await Promise.all([
          getCashiers(ownerUid),
          fetchSubscription(ownerUid, true, effectiveUser, true),
        ]);
        sub = loadedSub;
        setCashiers(cashierList);

        // Check saved cashier session in localStorage
        const savedCashierId = localStorage.getItem(`pos_cashier_id_${ownerUid}`);
        const savedRole = localStorage.getItem(`pos_active_role_${ownerUid}`) as UserRole;
        if (savedCashierId) {
          const found = cashierList.find((c) => c.id === savedCashierId);
          if (found) {
            setActiveCashier(found);
            resolvedRole = savedRole || "cashier";
            setActiveRole(resolvedRole);
          }
        } else {
          setIsAnonymousCashier(false);
        }
      }

      return { profile, sub, resolvedRole };
    } catch (err) {
      console.error("Error loading user shop profile & cashiers:", err);
      return { profile: null, sub: null, resolvedRole };
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        // Cegah eksekusi ganda bersamaan untuk UID yang sama
        if (syncingUserRef.current === currentUser.uid) {
          return;
        }
        syncingUserRef.current = currentUser.uid;

        try {
          // Periksa apakah ini sesi Kasir Custom Token yang terikat ke tenantOwnerUid
          const tokenResult = await currentUser.getIdTokenResult();
          const claims = tokenResult.claims || {};
          const claimIsCashier = claims.isCashierSession === true;
          const claimOwnerUid = typeof claims.tenantOwnerUid === "string" ? claims.tenantOwnerUid : "";
          const claimCashierId = typeof claims.cashierId === "string" ? claims.cashierId : "";
          const claimRole: UserRole =
            claims.role === "supervisor" ? "supervisor" : "cashier";

          if (claimIsCashier && claimOwnerUid) {
            setIsAnonymousCashier(true);
            setTargetStoreOwnerUid(claimOwnerUid);
            setActiveRole(claimRole);

            const [profile, ownCashier, sub] = await Promise.all([
              getShopProfile(claimOwnerUid),
              claimCashierId ? getCashierById(claimOwnerUid, claimCashierId) : Promise.resolve(null),
              fetchSubscription(claimOwnerUid, true),
            ]);
            setShopProfile(profile);
            if (ownCashier) {
              setActiveCashier(ownCashier);
              setCashiers([ownCashier]);
            }

            await syncSessionCookie(tokenResult.token, claimRole, sub, profile, claimOwnerUid);
            // Daftarkan perangkat kasir ke trial ledger jika toko berstatus trial
            if (sub?.status === "trial" || sub?.planId === "trial") {
              registerDeviceForTrial(currentUser, claimOwnerUid, claimRole).catch(() => {});
            }
          } else if (currentUser.isAnonymous) {
            // Sesi anonim lama tidak lagi diizinkan oleh aturan keamanan multi-tenant -> paksa logout bersih
            await firebaseSignOut(auth).catch(() => {});
            fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
          } else {
            setIsAnonymousCashier(false);
            setTargetStoreOwnerUid(null);
            const { profile, sub, resolvedRole } = await fetchProfileAndCashiers(
              currentUser.uid,
              true,
              currentUser
            );
            await syncSessionCookie(tokenResult.token, resolvedRole, sub, profile, currentUser.uid);
          }
        } finally {
          syncingUserRef.current = null;
        }
      } else {
        syncingUserRef.current = null;
        setShopProfile(null);
        setCashiers([]);
        setActiveCashier(null);
        setActiveRole("owner");
        setTargetStoreOwnerUid(null);
        setIsAnonymousCashier(false);
        setSubscription(null);
        // Force clear backend session cookies when firebase user is logged out/deleted
        fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    try {
      setLoading(true);
      await signInWithPopup(auth, googleProvider);
      // onAuthStateChanged akan otomatis mengambil profil, subscription, dan menyinkronkan 1x session cookie tanpa duplikasi
    } catch (error: any) {
      console.error("Error signing in with Google:", error);
      setLoading(false);
      throw error;
    }
  };

  const registerWithPhonePassword = async (
    phone: string,
    password: string,
    displayName?: string
  ) => {
    if (!isValidIdPhone(phone)) {
      throw Object.assign(new Error("Format nomor HP tidak valid (contoh: 081234567890)."), {
        code: "auth/invalid-phone-number",
      });
    }
    try {
      setLoading(true);
      const syntheticEmail = phoneToSyntheticEmail(phone);
      const cred = await createUserWithEmailAndPassword(auth, syntheticEmail, password);
      if (displayName?.trim()) {
        await updateProfile(cred.user, { displayName: displayName.trim() }).catch(() => {});
      }
    } catch (error: any) {
      setLoading(false);
      throw error;
    }
  };

  const signInWithPhonePassword = async (phone: string, password: string) => {
    if (!isValidIdPhone(phone)) {
      throw Object.assign(new Error("Format nomor HP tidak valid (contoh: 081234567890)."), {
        code: "auth/invalid-phone-number",
      });
    }
    try {
      setLoading(true);
      const syntheticEmail = phoneToSyntheticEmail(phone);
      await signInWithEmailAndPassword(auth, syntheticEmail, password);
    } catch (error: any) {
      setLoading(false);
      throw error;
    }
  };

  const registerWithEmailPassword = async (
    email: string,
    password: string,
    displayName?: string
  ) => {
    try {
      setLoading(true);
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (displayName?.trim()) {
        await updateProfile(cred.user, { displayName: displayName.trim() }).catch(() => {});
      }
      // Kirim tautan verifikasi email otomatis sesuai standar OWASP ASVS
      await sendEmailVerification(cred.user).catch((vErr) => {
        console.warn("Could not send initial verification email:", vErr);
      });
    } catch (error: any) {
      setLoading(false);
      throw error;
    }
  };

  const signInWithEmailPassword = async (email: string, password: string) => {
    try {
      setLoading(true);
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (error: any) {
      setLoading(false);
      throw error;
    }
  };

  const sendResetPasswordEmail = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerificationEmail = async () => {
    const activeUser = auth.currentUser || user;
    if (!activeUser) throw new Error("Pengguna belum login.");
    await sendEmailVerification(activeUser);
  };

  const verifyOwnerPin = async (
    pin: string
  ): Promise<{ valid: boolean; error?: string }> => {
    const activeUser = auth.currentUser || user;
    if (!activeUser) return { valid: false, error: "Sesi belum aktif." };
    try {
      const idToken = await activeUser.getIdToken();
      const res = await fetch("/api/auth/verify-pin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ mode: "owner", pin: pin.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.valid) {
        return { valid: true };
      }
      return { valid: false, error: json.error || "PIN Pemilik salah." };
    } catch {
      return { valid: false, error: "Gagal memverifikasi PIN Pemilik ke server." };
    }
  };

  const sendPhoneOtp = async (
    phone: string,
    recaptchaContainerId: string
  ): Promise<ConfirmationResult> => {
    if (!isValidIdPhone(phone)) {
      throw Object.assign(new Error("Format nomor HP tidak valid (contoh: 081234567890)."), {
        code: "auth/invalid-phone-number",
      });
    }
    const e164 = formatPhoneToE164(phone);
    const w = window as unknown as { __posRecaptchaVerifier?: RecaptchaVerifier };
    if (w.__posRecaptchaVerifier) {
      try {
        w.__posRecaptchaVerifier.clear();
      } catch {
        // ignore
      }
      w.__posRecaptchaVerifier = undefined;
    }
    const verifier = new RecaptchaVerifier(auth, recaptchaContainerId, {
      size: "invisible",
    });
    w.__posRecaptchaVerifier = verifier;
    try {
      return await signInWithPhoneNumber(auth, e164, verifier);
    } catch (err) {
      try {
        verifier.clear();
      } catch {
        // ignore
      }
      w.__posRecaptchaVerifier = undefined;
      throw err;
    }
  };

  const confirmPhoneOtp = async (
    confirmationResult: ConfirmationResult,
    otpCode: string,
    displayName?: string
  ) => {
    try {
      setLoading(true);
      const cred = await confirmationResult.confirm(otpCode.trim());
      if (displayName?.trim() && !cred.user.displayName) {
        await updateProfile(cred.user, { displayName: displayName.trim() }).catch(() => {});
      }
    } catch (error: any) {
      setLoading(false);
      throw error;
    }
  };

  // Login Kasir dengan Kode Toko & PIN (Firebase Custom Token terikat ke tenantOwnerUid)
  const loginWithStoreCodeAndPin = async (
    storeCode: string,
    pin: string
  ): Promise<{ success: boolean; message: string }> => {
    try {
      setLoading(true);
      const cleanCode = storeCode.toUpperCase().trim();
      const cleanPin = pin.trim();

      // 1. Verifikasi kode toko & PIN di Cloud Function dan dapatkan Custom Token terikat tenant
      const verifyRes = await verifyCashierLoginByStoreCode(cleanCode, cleanPin);
      if (!verifyRes || !verifyRes.customToken) {
        return {
          success: false,
          message: "Kode Toko tidak ditemukan atau PIN Kasir salah!",
        };
      }

      // 2. Autentikasi ke Firebase Auth menggunakan Custom Token (membawa claim tenantOwnerUid & role)
      const cred = await signInWithCustomToken(auth, verifyRes.customToken);
      const authUser = cred.user;
      const effectiveRole: UserRole =
        verifyRes.cashier.role === "supervisor" ? "supervisor" : "cashier";

      // 3. Muat profil toko & subscription setelah token kasir aktif (diizinkan oleh isTenantCashier)
      const [profile, loadedSub] = await Promise.all([
        getShopProfile(verifyRes.ownerUid),
        fetchSubscription(verifyRes.ownerUid, true),
      ]);

      // 4. Set state aktif ke mode Kasir/Supervisor terhubung dengan Owner Toko
      setIsAnonymousCashier(true);
      setTargetStoreOwnerUid(verifyRes.ownerUid);
      setActiveCashier(verifyRes.cashier);
      setActiveRole(effectiveRole);
      setShopProfile(profile);
      setCashiers([verifyRes.cashier]);

      // 5. Simpan metadata non-sensitif ke localStorage
      localStorage.setItem("pos_anon_owner_uid", verifyRes.ownerUid);
      localStorage.setItem("pos_anon_cashier_id", verifyRes.cashier.id);
      localStorage.setItem("pos_anon_store_code", cleanCode);

      const token = await authUser.getIdToken(true);
      await syncSessionCookie(
        token,
        effectiveRole,
        loadedSub,
        profile,
        verifyRes.ownerUid
      );

      // Daftarkan perangkat kasir ke trial ledger bila toko sedang trial
      if (loadedSub?.status === "trial" || loadedSub?.planId === "trial") {
        registerDeviceForTrial(authUser, verifyRes.ownerUid, effectiveRole).catch(() => {});
      }

      return {
        success: true,
        message: `Selamat datang, ${verifyRes.cashier.name}! Berhasil masuk kasir ${profile?.shopName || verifyRes.shopName || "Toko"}.`,
      };
    } catch (error: any) {
      console.error("Error logging in cashier with custom token:", error);
      return {
        success: false,
        message: error.message || "Terjadi kesalahan sistem saat login kasir.",
      };
    } finally {
      setLoading(false);
    }
  };

  const generateNewStoreCode = async (customCode?: string): Promise<string> => {
    if (!user) throw new Error("Pengguna belum login");
    const code = await generateStoreCodeForOwner(
      user.uid,
      shopProfile?.shopName || "Toko",
      shopProfile?.ownerName || user.displayName || "Pemilik",
      customCode
    );
    if (shopProfile) {
      setShopProfile({ ...shopProfile, storeCode: code });
    }
    return code;
  };

  const signOut = async () => {
    try {
      setLoading(true);
      // Bersihkan seluruh localStorage sesi kasir & owner
      localStorage.removeItem("pos_anon_owner_uid");
      localStorage.removeItem("pos_anon_cashier_id");
      localStorage.removeItem("pos_anon_store_code");
      if (user?.uid) {
        localStorage.removeItem(`pos_cashier_id_${user.uid}`);
        localStorage.removeItem(`pos_active_role_${user.uid}`);
      }

      // Bersihkan session cookies
      try {
        await fetch("/api/auth/session", { method: "DELETE" });
      } catch (err) {
        console.warn("Failed clearing session cookies:", err);
      }

      await firebaseSignOut(auth);
      setUser(null);
      setShopProfile(null);
      setCashiers([]);
      setActiveCashier(null);
      setActiveRole("owner");
      setTargetStoreOwnerUid(null);
      setIsAnonymousCashier(false);
      setSubscription(null);
    } catch (error) {
      console.error("Error signing out:", error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const refreshShopProfile = async () => {
    if (storeOwnerUid) {
      const profile = await getShopProfile(storeOwnerUid);
      setShopProfile(profile);
    }
  };

  const refreshCashiers = async () => {
    if (storeOwnerUid) {
      const list = await getCashiers(storeOwnerUid);
      setCashiers(list);
    }
  };

  const refreshSubscription = async () => {
    if (storeOwnerUid) {
      await fetchSubscription(storeOwnerUid);
    }
  };

  const loginCashierWithPin = async (pin: string, cashierId?: string): Promise<boolean> => {
    if (!storeOwnerUid) return false;
    const cleanPin = pin.trim();
    const activeUser = auth.currentUser || user;

    // 1. Prioritaskan verifikasi server `/api/auth/verify-pin` (mendukung hash scrypt$ & legacy plaintext)
    if (activeUser) {
      try {
        const idToken = await activeUser.getIdToken();
        const res = await fetch("/api/auth/verify-pin", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            mode: "cashier",
            pin: cleanPin,
            ...(cashierId ? { cashierId } : {}),
          }),
        });
        if (res.ok) {
          const json = await res.json();
          if (json?.valid && json?.cashier) {
            const matchedCashier =
              cashiers.find((c) => c.id === json.cashier.id) || (json.cashier as Cashier);
            const nextRole: UserRole =
              json.cashier.role === "supervisor" ? "supervisor" : "cashier";
            setActiveCashier(matchedCashier);
            setActiveRole(nextRole);
            localStorage.setItem(`pos_cashier_id_${storeOwnerUid}`, matchedCashier.id);
            localStorage.setItem(`pos_active_role_${storeOwnerUid}`, nextRole);
            await syncSessionCookie(undefined, nextRole);
            return true;
          }
          return false;
        }
        if (res.status === 401 || res.status === 403 || res.status === 404) {
          return false;
        }
      } catch (err) {
        console.warn("[loginCashierWithPin] Server verify fallback:", err);
      }
    }

    // 2. Fallback offline hanya untuk PIN legacy plaintext (hash scrypt$ tidak bisa diverifikasi offline)
    let targetCashier: Cashier | undefined;
    if (cashierId) {
      targetCashier = cashiers.find((c) => c.id === cashierId);
    } else {
      targetCashier = cashiers.find((c) => c.pin === cleanPin);
    }

    if (
      targetCashier &&
      !targetCashier.pin.startsWith("scrypt$") &&
      targetCashier.pin === cleanPin &&
      targetCashier.isActive
    ) {
      const nextRole: UserRole =
        targetCashier.role === "supervisor" ? "supervisor" : "cashier";
      setActiveCashier(targetCashier);
      setActiveRole(nextRole);
      localStorage.setItem(`pos_cashier_id_${storeOwnerUid}`, targetCashier.id);
      localStorage.setItem(`pos_active_role_${storeOwnerUid}`, nextRole);
      await syncSessionCookie(undefined, nextRole);
      return true;
    }
    return false;
  };

  const logoutCashier = () => {
    setActiveCashier(null);
    setActiveRole("owner");
    if (storeOwnerUid) {
      localStorage.removeItem(`pos_cashier_id_${storeOwnerUid}`);
      localStorage.setItem(`pos_active_role_${storeOwnerUid}`, "owner");
    }
    syncSessionCookie(undefined, "owner");
  };

  const switchRoleToOwner = async (
    ownerPin?: string
  ): Promise<{ success: boolean; message?: string }> => {
    // Kasir sesi terpisah (login dengan Kode Toko + PIN di perangkat terpisah) DILARANG naik ke Mode Owner
    if (isAnonymousCashier || user?.isAnonymous) {
      console.warn("Blocked separate-device cashier attempting to escalate to owner role.");
      return {
        success: false,
        message: "Sesi kasir di perangkat terpisah tidak dapat masuk ke Mode Pemilik.",
      };
    }

    // Jika pemilik sudah mengatur PIN Pemilik (`ownerPin`), WAJIB verifikasi di server sebelum naik ke Mode Owner
    if (shopProfile?.ownerPin && shopProfile.ownerPin.trim().length > 0) {
      const check = await verifyOwnerPin(ownerPin || "");
      if (!check.valid) {
        return {
          success: false,
          message: check.error || "PIN Pemilik salah atau belum diisi.",
        };
      }
    }

    setActiveRole("owner");
    if (storeOwnerUid) {
      localStorage.setItem(`pos_active_role_${storeOwnerUid}`, "owner");
    }
    await syncSessionCookie(undefined, "owner");
    return { success: true };
  };

  const completeOnboarding = async (
    industry: IndustryPack,
    profileData?: Partial<ShopProfile>,
    setupOptions?: OnboardingSetupOptions
  ): Promise<{
    storeCode: string;
    setupResult: OnboardingApplyResult;
    subscription: UserSubscription | null;
  }> => {
    const activeAuthUser = user || auth.currentUser;
    const effectiveUid = storeOwnerUid || activeAuthUser?.uid || "";

    if (!effectiveUid || !activeAuthUser) {
      throw new Error("Sesi pengguna belum aktif. Silakan masuk terlebih dahulu.");
    }

    // 1. Pastikan profil eksisting & storeCode tersedia
    const existingProfile = shopProfile || (await getShopProfile(effectiveUid));
    let resolvedStoreCode = profileData?.storeCode || existingProfile?.storeCode || "";
    const resolvedShopName = profileData?.shopName || existingProfile?.shopName || "Toko Baru";
    const resolvedOwnerName =
      profileData?.ownerName || existingProfile?.ownerName || activeAuthUser.displayName || "Pemilik Toko";

    if (!resolvedStoreCode) {
      try {
        resolvedStoreCode = await generateStoreCodeForOwner(
          effectiveUid,
          resolvedShopName,
          resolvedOwnerName
        );
      } catch (e) {
        console.warn("Could not generate store code during onboarding:", e);
      }
    }

    // 2. Update shop profile in state and Firestore
    const newProfile: ShopProfile = {
      ...(existingProfile || ({} as ShopProfile)),
      ...profileData,
      userId: effectiveUid,
      industry,
      shopName: resolvedShopName,
      ownerName: resolvedOwnerName,
      email: profileData?.email || existingProfile?.email || activeAuthUser.email || "",
      phoneNumber: profileData?.phoneNumber ?? existingProfile?.phoneNumber ?? "",
      address: profileData?.address ?? existingProfile?.address ?? "",
      storeCode: resolvedStoreCode || existingProfile?.storeCode,
      onboardingCompleted: true,
      initialCashierCount:
        setupOptions?.cashiers?.length ||
        profileData?.initialCashierCount ||
        existingProfile?.initialCashierCount ||
        1,
    };

    setShopProfile(newProfile);
    await saveShopProfile(effectiveUid, newProfile);

    // 3. Evaluasi anti-trial-abuse + simpan industry & verifikasi phoneHash via Server Admin SDK
    const evaluatedSub = await evaluateTrialOnServer(activeAuthUser, {
      industry,
      phoneNumber: newProfile.phoneNumber,
    });
    const mergedSub: UserSubscription | null = evaluatedSub
      ? { ...evaluatedSub, industry }
      : subscription
      ? { ...subscription, industry }
      : null;
    if (mergedSub) {
      setSubscription(mergedSub);
    }

    // 4. Terapkan batch setup kasir, kategori industri, produk starter, & meja
    const setupResult = await applyOnboardingSetup(effectiveUid, industry, setupOptions);

    // 5. Muat ulang daftar kasir terbaru ke state
    try {
      const latestCashiers = await getCashiers(effectiveUid);
      setCashiers(latestCashiers);
    } catch (e) {
      console.warn("Could not refresh cashiers after onboarding:", e);
    }

    // 6. Re-sync session & plan cookies via API
    let freshToken: string | undefined;
    try {
      freshToken = await activeAuthUser.getIdToken();
    } catch {
      freshToken = activeAuthUser.uid;
    }
    await syncSessionCookie(freshToken, "owner", mergedSub, newProfile, effectiveUid);

    return {
      storeCode: resolvedStoreCode || newProfile.storeCode || "",
      setupResult,
      subscription: mergedSub,
    };
  };


  return (
    <AuthContext.Provider
      value={{
        user,
        storeOwnerUid,
        shopProfile,
        cashiers,
        outlets,
        activeOutletId,
        setActiveOutletId,
        refreshOutlets,
        activeCashier,
        activeRole,
        systemRole: isSuperAdmin ? "super_admin" : "owner",
        isSuperAdmin,
        activeIndustry,
        activeTier,
        isAnonymousCashier,
        isEmailUnverified,
        loading,
        subscription,
        isPro,
        isTrialActive,
        isTrialBlocked,
        trialBlockReason,
        trialBlockedHintEmail,
        trialDaysLeft,
        isUpgradeModalOpen,
        openUpgradeModal: () => setIsUpgradeModalOpen(true),
        closeUpgradeModal: () => setIsUpgradeModalOpen(false),
        refreshSubscription,
        signInWithGoogle,
        registerWithPhonePassword,
        signInWithPhonePassword,
        registerWithEmailPassword,
        signInWithEmailPassword,
        sendResetPasswordEmail,
        resendVerificationEmail,
        verifyOwnerPin,
        sendPhoneOtp,
        confirmPhoneOtp,
        loginWithStoreCodeAndPin,
        generateNewStoreCode,
        signOut,
        refreshShopProfile,
        refreshCashiers,
        completeOnboarding,
        loginCashierWithPin,
        logoutCashier,
        switchRoleToOwner,
      }}
    >
      {children}

      {/* Global Upgrade PRO Modal powered by Mayar.id */}
      <UpgradeProModal
        isOpen={isUpgradeModalOpen}
        onClose={() => setIsUpgradeModalOpen(false)}
      />

      {/* First-Time Login 30-Day Free Trial Welcome Modal */}
      <TrialWelcomeModal />
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
