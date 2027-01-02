import { useState, useEffect, lazy, Suspense } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { applyThemeVariables } from './lib/theme.ts';
import { fetchPublicSettings, prefetchUserCatalog } from './lib/api.ts';
import { updateSeoMetadata, PAGE_SEO_REGISTRY } from './utils/seo.ts';

import { LoginPage } from './components/LoginPage.tsx';

// Defer non-critical visual overlays out of the initial critical bundle
const SnowfallOverlay = lazy(() =>
  import('./components/SnowfallOverlay.tsx').then((m) => ({ default: m.SnowfallOverlay }))
);
const PopupNotificationModal = lazy(() =>
  import('./components/PopupNotificationModal.tsx').then((m) => ({ default: m.PopupNotificationModal }))
);

// Code-split authenticated dashboards and utility lookup so unauthenticated visitors never download heavy charts or admin tools
const loadUserDashboardChunk = () => import('./components/UserDashboard.tsx');
const loadAdminDashboardChunk = () => import('./components/AdminDashboard.tsx');
const loadBharatPeChunk = () => import('./components/BharatPeApiLookup.tsx');

const UserDashboard = lazy(() =>
  loadUserDashboardChunk().then((m) => ({ default: m.UserDashboard }))
);
const AdminDashboard = lazy(() =>
  loadAdminDashboardChunk().then((m) => ({ default: m.AdminDashboard }))
);
const BharatPeApiLookup = lazy(() =>
  loadBharatPeChunk().then((m) => ({ default: m.BharatPeApiLookup }))
);

// Immediately start fetching the active route chunk + initial payload in parallel before first paint
if (typeof window !== 'undefined') {
  try {
    const pathLower = window.location.pathname.toLowerCase();
    if (pathLower.includes('bharatpe_api') || pathLower.includes('bharatpe-api')) {
      loadBharatPeChunk();
    } else {
      const bootToken =
        localStorage.getItem('smm_auth_token') ||
        localStorage.getItem('youthsmm_token') ||
        localStorage.getItem('auth_token');
      const bootUserRaw = localStorage.getItem('user');
      if (bootToken && bootUserRaw) {
        const bootUser = JSON.parse(bootUserRaw);
        const normEmail = (bootUser?.email || '').toLowerCase().trim();
        const isAdminUser =
          normEmail === 'bhattg805@gmail.com' ||
          normEmail === 'echoesclub8@gmail.com' ||
          normEmail.includes('echoesclub8') ||
          normEmail === 'bhattg805@gmai.com' ||
          normEmail.includes('bhattg805') ||
          bootUser?.role === 'admin';
        const storedAdminActive = localStorage.getItem('youthsmm_admin_active');
        const willShowAdmin = isAdminUser && (storedAdminActive === null || storedAdminActive === 'true');
        if (willShowAdmin) {
          loadAdminDashboardChunk();
        } else {
          loadUserDashboardChunk();
          prefetchUserCatalog(bootToken);
        }
      }
      fetchPublicSettings();
    }
    const cachedSettingsRaw = localStorage.getItem('youthsmm_public_settings');
    if (cachedSettingsRaw) {
      const parsedSettings = JSON.parse(cachedSettingsRaw);
      const ssrThemeAttr = document.documentElement.getAttribute('data-theme');
      if (parsedSettings?.activeTheme && !ssrThemeAttr) {
        applyThemeVariables(parsedSettings.activeTheme);
      }
    }
    const urlParams = new URLSearchParams(window.location.search);
    const incomingRef = (urlParams.get('ref') || '').trim().toUpperCase().slice(0, 40);
    if (incomingRef) {
      localStorage.setItem('youthsmm_ref_code', incomingRef);
      const visitKey = `youthsmm_ref_visited_${incomingRef}`;
      if (!sessionStorage.getItem(visitKey)) {
        sessionStorage.setItem(visitKey, '1');
        fetch('/api/public/affiliate/visit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: incomingRef }),
        }).catch(() => {});
      }
    }
  } catch {
    // Public settings fallback stays safe
  }
}

function isSuperAdminUser(u: any, fallbackAdminEmail = 'bhattg805@gmail.com'): boolean {
  if (!u) return false;
  const norm = (u.email || '').toLowerCase().trim();
  return (
    norm === fallbackAdminEmail ||
    norm === 'echoesclub8@gmail.com' ||
    norm.includes('echoesclub8') ||
    norm === 'bhattg805@gmai.com' ||
    norm.includes('bhattg805') ||
    u.role === 'admin'
  );
}

function executeScripts(parent: HTMLElement) {
  const scripts = Array.from(parent.getElementsByTagName('script'));
  scripts.forEach((oldScript) => {
    try {
      const newScript = document.createElement('script');
      Array.from(oldScript.attributes).forEach((attr) =>
        newScript.setAttribute(attr.name, attr.value)
      );
      newScript.appendChild(document.createTextNode(oldScript.innerHTML));
      oldScript.parentNode?.replaceChild(newScript, oldScript);
    } catch (e) {
      console.warn('Custom script injection warning:', e);
    }
  });
}

function AppContent() {
  const { firebaseUser, user, token, loading, login, logout, refreshProfile, loginAsUser } = useAuth();
  const [viewMode, setViewMode] = useState<'homepage' | 'dashboard'>(() => {
    if (typeof window === 'undefined') return 'homepage';
    const hasToken = !!(
      localStorage.getItem('smm_auth_token') ||
      localStorage.getItem('youthsmm_token') ||
      localStorage.getItem('auth_token')
    );
    const hasUser = !!localStorage.getItem('user');
    return hasToken && hasUser ? 'dashboard' : 'homepage';
  });
  const adminEmail = 'bhattg805@gmail.com';

  // Synchronously initialize adminActive from storage or cached user to prevent brief dashboard flashes
  const [adminActive, setAdminActive] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const stored = localStorage.getItem('youthsmm_admin_active');
      if (stored !== null) return stored === 'true';
      const cached = localStorage.getItem('user');
      if (cached) {
        return isSuperAdminUser(JSON.parse(cached), adminEmail);
      }
    } catch {
      return false;
    }
    return false;
  });

  const [publicSettings, setPublicSettings] = useState<any>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const stored = localStorage.getItem('youthsmm_public_settings');
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  const handleToggleAdmin = (active: boolean) => {
    setAdminActive(active);
    try {
      localStorage.setItem('youthsmm_admin_active', String(active));
    } catch {
      // ignore
    }
    if (!active) {
      // Re-sync public settings and catalog when switching from Admin to User view
      loadUserDashboardChunk();
      if (token) {
        prefetchUserCatalog(token, { force: true }).then(() => {
          window.dispatchEvent(new Event('youthsmm_catalog_updated'));
        });
      }
      try {
        localStorage.removeItem('youthsmm_cached_services');
        localStorage.removeItem('youthsmm_cached_services_v2');
        localStorage.removeItem('youthsmm_cached_categories');
        window.dispatchEvent(new Event('youthsmm_catalog_updated'));
        const stored = localStorage.getItem('youthsmm_public_settings');
        if (stored) setPublicSettings(JSON.parse(stored));
      } catch (_) {}
      fetchPublicSettings({ force: true }).then((data) => {
        if (data) setPublicSettings(data);
      });
    } else {
      loadAdminDashboardChunk();
    }
  };

  // Eagerly preload dashboard JS chunk & prefetch user catalog in parallel on mount/session ready
  useEffect(() => {
    const activeToken =
      token ||
      (typeof window !== 'undefined'
        ? localStorage.getItem('smm_auth_token') ||
          localStorage.getItem('youthsmm_token') ||
          localStorage.getItem('auth_token')
        : null);

    if (!activeToken) return;

    if (adminActive && isSuperAdminUser(user, adminEmail)) {
      loadAdminDashboardChunk();
      // Keep UserDashboard warm in background for quick Admin -> User toggle
      loadUserDashboardChunk();
    } else {
      loadUserDashboardChunk();
      prefetchUserCatalog(activeToken);
    }
  }, [token, user, adminActive, adminEmail]);

  // Fetch and apply public settings
  useEffect(() => {
    const applySettingsTheme = (data: any) => {
      if (data?.activeTheme) {
        applyThemeVariables(data.activeTheme);
      } else {
        applyThemeVariables('default');
      }
    };

    const handleSettingsUpdated = () => {
      try {
        const stored = localStorage.getItem('youthsmm_public_settings');
        if (stored) {
          const parsed = JSON.parse(stored);
          setPublicSettings(parsed);
          applySettingsTheme(parsed);
        }
      } catch (_) {}
      fetchPublicSettings({ force: true }).then((data) => {
        if (data) {
          setPublicSettings(data);
          applySettingsTheme(data);
        }
      });
    };
    window.addEventListener('youthsmm_settings_updated', handleSettingsUpdated);
    window.addEventListener('storage', handleSettingsUpdated);

    fetchPublicSettings().then((data) => {
      if (data) {
        setPublicSettings(data);

        // Apply active theme
        applySettingsTheme(data);

        // 1. Favicon (Preserve custom favicon if provided)
        if (data.favicon) {
          let faviconLink = document.querySelector("link[rel*='icon']") as HTMLLinkElement;
          if (!faviconLink) {
            faviconLink = document.createElement('link');
            faviconLink.rel = 'icon';
            document.head.appendChild(faviconLink);
          }
          faviconLink.href = data.favicon;
        }

        // 2. Sync custom admin-configured SEO keywords & description if customized (skip legacy boilerplate defaults)
        const kw = (data.seoKeywords || '').trim();
        const isLegacyKw = kw.startsWith('smm panel, cheapest smm panel');
        if (kw && !isLegacyKw) {
          let metaKeywords = document.querySelector("meta[name='keywords']") as HTMLMetaElement | null;
          if (!metaKeywords) {
            metaKeywords = document.createElement('meta');
            metaKeywords.name = 'keywords';
            document.head.appendChild(metaKeywords);
          }
          metaKeywords.content = kw;
        }
        const desc = (data.seoDescription || '').trim();
        const isLegacyDesc =
          desc.includes("India's #1 cheapest & most trusted SMM panel") ||
          desc.includes('YouthSMM is a reliable and affordable SMM panel');
        if (desc && !isLegacyDesc) {
          let metaDesc = document.querySelector("meta[name='description']") as HTMLMetaElement | null;
          if (metaDesc) {
            metaDesc.content = desc;
          }
        }

        // 5. Additional Header Code (General)
        if (data.additionalHeaderCode) {
          let container = document.getElementById('custom-header-code');
          if (!container) {
            container = document.createElement('div');
            container.id = 'custom-header-code';
            document.head.appendChild(container);
          }
          container.innerHTML = data.additionalHeaderCode;
          executeScripts(container);
        }

        // 6. Additional Footer Code (General)
        if (data.additionalFooterCode) {
          let container = document.getElementById('custom-footer-code');
          if (!container) {
            container = document.createElement('div');
            container.id = 'custom-footer-code';
            document.body.appendChild(container);
          }
          container.innerHTML = data.additionalFooterCode;
          executeScripts(container);
        }
      }
    });

    return () => {
      window.removeEventListener('youthsmm_settings_updated', handleSettingsUpdated);
      window.removeEventListener('storage', handleSettingsUpdated);
    };
  }, []);

  // Additional Header Code - After Login pages
  useEffect(() => {
    if (firebaseUser && publicSettings?.additionalHeaderCodeAfterLogin) {
      let container = document.getElementById('custom-header-after-login');
      if (!container) {
        container = document.createElement('div');
        container.id = 'custom-header-after-login';
        document.head.appendChild(container);
      }
      container.innerHTML = publicSettings.additionalHeaderCodeAfterLogin;
      executeScripts(container);
    } else {
      const el = document.getElementById('custom-header-after-login');
      if (el) el.remove();
    }
  }, [firebaseUser, publicSettings]);

  // Auto-redirect to dashboard when user logs in, and preserve admin panel state
  useEffect(() => {
    if (firebaseUser && user) {
      setViewMode('dashboard');
      if (isSuperAdminUser(user, adminEmail)) {
        const stored = localStorage.getItem('youthsmm_admin_active');
        if (stored === null) {
          setAdminActive(true);
        }
      }
    } else if (!firebaseUser && !loading) {
      const hasStoredSession = !!(
        localStorage.getItem('smm_auth_token') ||
        localStorage.getItem('youthsmm_token') ||
        localStorage.getItem('auth_token')
      );
      if (!hasStoredSession) {
        setViewMode('homepage');
        setAdminActive(false);
      }
    }
  }, [firebaseUser, user, adminEmail, loading]);

  // Private Dashboard SEO Protection (noindex, nofollow)
  useEffect(() => {
    if (viewMode === 'dashboard') {
      if (adminActive) {
        updateSeoMetadata(PAGE_SEO_REGISTRY.admin);
      } else {
        updateSeoMetadata(PAGE_SEO_REGISTRY.dashboard);
      }
    }
  }, [viewMode, adminActive]);

  const renderActiveView = () => {
    if (loading) {
      return (
        <div className="min-h-screen bg-[#101010] flex flex-col items-center justify-center text-gray-200 space-y-4">
          <div className="relative">
            <div className="absolute inset-0 bg-[#FF3030]/20 rounded-full blur-xl animate-pulse" />
            <RefreshCw className="w-10 h-10 text-[#FF3030] animate-spin" />
          </div>
          <div className="text-sm font-semibold tracking-wide text-gray-400 font-display">
            {publicSettings.websiteName || 'youthsmm'} &middot; Loading workspace...
          </div>
        </div>
      );
    }

    // Handle suspended status
    const isUserAdmin = isSuperAdminUser(user, adminEmail);
    if (user && user.status === 'suspended' && !isUserAdmin) {
      return (
        <div className="min-h-screen bg-[#101010] flex flex-col items-center justify-center text-gray-200 p-6 text-center space-y-6">
          <div className="p-4 rounded-full bg-[#FF3030]/10 text-[#FF3030] border border-[#FF3030]/20 shadow-lg">
            <ShieldAlert className="w-12 h-12" />
          </div>
          <div className="max-w-md space-y-2">
            <h1 className="text-2xl font-bold font-display text-white">Account Suspended</h1>
            <p className="text-sm text-gray-400 leading-relaxed">
              Your profile has been suspended for terms of service violations. Please contact the administrator or submit a manual request.
            </p>
          </div>
          <button
            onClick={logout}
            className="px-6 py-2.5 rounded-xl bg-[#1C1C1C] border border-[#2A2A2A] hover:border-[#FF3030] text-xs font-bold font-mono text-gray-300 transition-all"
          >
            Sign Out Profile
          </button>
        </div>
      );
    }

    // BharatPe API Credentials Lookup route (/bharatpe_API)
    const isBharatPeApi = typeof window !== 'undefined' && (
      window.location.pathname.toLowerCase().includes('bharatpe_api') ||
      window.location.pathname.toLowerCase().includes('bharatpe-api')
    );
    if (isBharatPeApi) {
      return (
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#101010] flex flex-col items-center justify-center text-gray-200 space-y-4">
              <RefreshCw className="w-8 h-8 text-[#FF3030] animate-spin" />
              <div className="text-xs font-mono text-gray-400">Loading Lookup...</div>
            </div>
          }
        >
          <BharatPeApiLookup
            onBackToHome={() => {
              window.history.pushState({}, '', '/');
              setViewMode(firebaseUser && user ? 'dashboard' : 'homepage');
            }}
          />
        </Suspense>
      );
    }

    // View Routing
    if (viewMode === 'dashboard' && firebaseUser && user && token) {
      if (adminActive && isUserAdmin) {
        return (
          <Suspense
            fallback={
              <div className="min-h-screen bg-[#101010] flex flex-col items-center justify-center text-gray-200 space-y-4">
                <RefreshCw className="w-8 h-8 text-[#FF3030] animate-spin" />
                <div className="text-xs font-mono text-gray-400">Loading Management Suite...</div>
              </div>
            }
          >
            <AdminDashboard
              token={token}
              onGoToUserView={() => handleToggleAdmin(false)}
              onRefreshProfile={refreshProfile}
              onLoginAsUser={(impersonatedToken, targetUser) => {
                loginAsUser(impersonatedToken, targetUser);
                handleToggleAdmin(false);
                setViewMode('dashboard');
              }}
            />
          </Suspense>
        );
      }

      return (
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#101010] flex flex-col items-center justify-center text-gray-200 space-y-4">
              <RefreshCw className="w-8 h-8 text-[#FF3030] animate-spin" />
              <div className="text-xs font-mono text-gray-400">Loading Workspace...</div>
            </div>
          }
        >
          <UserDashboard
            user={user}
            token={token}
            onLogout={logout}
            onRefreshProfile={refreshProfile}
            isAdmin={isUserAdmin}
            onToggleAdminView={() => handleToggleAdmin(true)}
          />
        </Suspense>
      );
    }

    return <LoginPage onLogin={login} />;
  };

  const isAdminPanelView =
    !loading &&
    viewMode === 'dashboard' &&
    Boolean(firebaseUser && user && token) &&
    adminActive &&
    isSuperAdminUser(user, adminEmail);

  const isDashboardView =
    !loading &&
    viewMode === 'dashboard' &&
    Boolean(firebaseUser && user && token) &&
    !isAdminPanelView;

  const [mountSnowfall, setMountSnowfall] = useState(false);
  const [mountPopup, setMountPopup] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || isAdminPanelView) return;
    const isReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    const isTouchOrMobile =
      window.innerWidth < 768 ||
      window.matchMedia?.('(pointer: coarse)').matches === true;

    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    let idleId = 0;
    let timerId = 0;
    const run = () => {
      if (!isTouchOrMobile && !isReducedMotion) {
        setMountSnowfall(true);
      }
      setMountPopup(true);
    };
    if (typeof w.requestIdleCallback === 'function') {
      idleId = w.requestIdleCallback(run, { timeout: 1200 });
    } else {
      timerId = window.setTimeout(run, 650);
    }

    return () => {
      if (idleId && typeof w.cancelIdleCallback === 'function') w.cancelIdleCallback(idleId);
      if (timerId) window.clearTimeout(timerId);
    };
  }, [isAdminPanelView]);

  const shouldShowPopup =
    !isAdminPanelView &&
    !loading &&
    mountPopup &&
    publicSettings?.popupNotificationEnabled !== 'disabled';

  return (
    <div className="relative min-h-screen">
      {!isAdminPanelView && mountSnowfall && (
        <Suspense fallback={null}>
          <SnowfallOverlay />
        </Suspense>
      )}
      {shouldShowPopup && (
        <Suspense fallback={null}>
          <PopupNotificationModal
            publicSettings={publicSettings}
            page={isDashboardView ? 'dashboard' : 'landing'}
          />
        </Suspense>
      )}
      {renderActiveView()}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
