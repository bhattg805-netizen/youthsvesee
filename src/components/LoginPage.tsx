import React, { useState, useEffect, useMemo, useDeferredValue, lazy, Suspense } from 'react';
import {
  Lock,
  Sparkles,
  Eye,
  EyeOff,
  Mail,
  User,
  X,
  Search,
  CheckCircle,
  Users,
  ArrowRight,
  ShieldCheck,
  Zap,
  Globe,
  LogIn,
  UserPlus,
  Menu,
  Star,
  Send,
  HelpCircle,
  FileText,
  Layers
} from 'lucide-react';
import { Service } from '../types.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { getApiUrl, safeParseResponse, fetchPublicSettings } from '../lib/api.ts';
import { AnimatedLogo } from './AnimatedLogo.tsx';
import { LoginLiveTicker } from './LoginLiveTicker.tsx';
import { LoginStatsSection } from './LoginStatsSection.tsx';
import { ChristmasLights } from './ChristmasLights.tsx';
import { updateSeoMetadata, updateStructuredData, generateBreadcrumbSchema, generateFaqSchema, PAGE_SEO_REGISTRY } from '../utils/seo.ts';
import { parseLoginPageConfig } from '../lib/loginPageConfig.ts';
import { clampDiscountPercent, getDiscountedRate, formatDiscountLabel } from '../lib/pricing.ts';

const LoginModals = lazy(() =>
  import('./LoginModals.tsx').then((m) => ({ default: m.LoginModals }))
);
const LoginPlatformMarquee = lazy(() =>
  import('./LoginPlatformMarquee.tsx').then((m) => ({ default: m.LoginPlatformMarquee }))
);
const LoginFaqSection = lazy(() =>
  import('./LoginFaqSection.tsx').then((m) => ({ default: m.LoginFaqSection }))
);
const LoginFooter = lazy(() =>
  import('./LoginFooter.tsx').then((m) => ({ default: m.LoginFooter }))
);

type PublicCurrencyCode = 'INR' | 'USD' | 'EUR' | 'PKR';

const PUBLIC_CURRENCY_SYMBOLS: Record<PublicCurrencyCode, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  PKR: '₨',
};

const readStoredCurrency = (): PublicCurrencyCode => {
  try {
    const saved = localStorage.getItem('smm_currency');
    if (saved === 'INR' || saved === 'USD' || saved === 'EUR' || saved === 'PKR') {
      return saved;
    }
  } catch (_) {}
  return 'INR';
};

function getInitialPublicRouteState() {
  const base = {
    services: false,
    blog: false,
    blogSlug: null as string | null,
    about: false,
    api: false,
    childPanels: false,
    affiliates: false,
    terms: false,
    privacy: false,
    contact: false,
    faq: false,
    notFound: false,
    isLoginRoute: false,
    authMode: 'signin' as 'signin' | 'register',
    q: '',
    category: 'All',
  };
  if (typeof window === 'undefined') return base;
  const rawPath = window.location.pathname || '/';
  const path = rawPath === '/' ? '/' : rawPath.toLowerCase().replace(/\/+$/, '');
  const params = new URLSearchParams(window.location.search);

  if (path === '/') return base;
  if (path === '/services') {
    base.services = true;
    base.q = params.get('q') || '';
    base.category = params.get('category') || 'All';
  } else if (path === '/blog') {
    base.blog = true;
  } else if (path.startsWith('/blog/')) {
    base.blog = true;
    base.blogSlug = decodeURIComponent(rawPath.replace(/^\/blog\//i, '').replace(/\/+$/, '')) || null;
  } else if (path === '/about') {
    base.about = true;
  } else if (path === '/terms') {
    base.terms = true;
  } else if (path === '/privacy') {
    base.privacy = true;
  } else if (path === '/contact' || path === '/support') {
    base.contact = true;
  } else if (path === '/api-docs' || path === '/api') {
    base.api = true;
  } else if (path === '/child-panels') {
    base.childPanels = true;
  } else if (path === '/affiliates') {
    base.affiliates = true;
  } else if (path === '/faq') {
    base.faq = true;
  } else if (path === '/register' || path === '/signup') {
    base.authMode = 'register';
  } else if (path === '/login' || path === '/signin') {
    base.authMode = 'signin';
    base.isLoginRoute = true;
  } else {
    base.notFound = true;
  }
  return base;
}

interface LoginPageProps {
  onLogin?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const initialRoute = useMemo(() => getInitialPublicRouteState(), []);
  const { authError, clearAuthError, loginLocal, registerLocal, loginGoogle, initiateGoogleOAuth } = useAuth();
  const [showServicesModal, setShowServicesModal] = useState(initialRoute.services);
  const [showMenuDrawer, setShowMenuDrawer] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);

  // Footer & FAQ Modals + Dedicated SEO Route Flags
  const [showAboutModal, setShowAboutModal] = useState(initialRoute.about);
  const [showBlogModal, setShowBlogModal] = useState(initialRoute.blog);
  const [activeBlogSlug, setActiveBlogSlug] = useState<string | null>(initialRoute.blogSlug);
  const [showApiModal, setShowApiModal] = useState(initialRoute.api);
  const [showChildPanelsModal, setShowChildPanelsModal] = useState(initialRoute.childPanels);
  const [showAffiliatesModal, setShowAffiliatesModal] = useState(initialRoute.affiliates);
  const [showTermsModal, setShowTermsModal] = useState(initialRoute.terms);
  const [showPrivacyModal, setShowPrivacyModal] = useState(initialRoute.privacy);
  const [showContactModal, setShowContactModal] = useState(initialRoute.contact);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [isFaqRoute, setIsFaqRoute] = useState(initialRoute.faq);
  const [isNotFoundRoute, setIsNotFoundRoute] = useState(initialRoute.notFound);
  const [isLoginRoute, setIsLoginRoute] = useState(initialRoute.isLoginRoute);
  const [publicSettings, setPublicSettings] = useState<any>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const stored = localStorage.getItem('youthsmm_public_settings');
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  const [services, setServices] = useState<Service[]>([]);
  const [servicesLoading, setServicesLoading] = useState(initialRoute.services);
  const [search, setSearch] = useState(initialRoute.q);
  const [filterCategory, setFilterCategory] = useState(initialRoute.category);
  const [visiblePublicServicesCount, setVisiblePublicServicesCount] = useState(50);

  useEffect(() => {
    setVisiblePublicServicesCount(50);
  }, [search, filterCategory, showServicesModal]);
  const [websiteName, setWebsiteName] = useState<string>(() => {
    if (typeof window === 'undefined') return 'youthsmm';
    try {
      const stored = localStorage.getItem('youthsmm_public_settings');
      if (stored) {
        const parsed = JSON.parse(stored);
        return parsed.websiteName || 'youthsmm';
      }
    } catch {}
    return 'youthsmm';
  });
  const [websiteLogo, setWebsiteLogo] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      const stored = localStorage.getItem('youthsmm_public_settings');
      if (stored) {
        const parsed = JSON.parse(stored);
        return parsed.websiteLogo || '';
      }
    } catch {}
    return '';
  });
  const [googleClientId, setGoogleClientId] = useState('');
  const [googleLoginStatus, setGoogleLoginStatus] = useState('enabled');
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const [authMode, setAuthMode] = useState<'signin' | 'register'>(initialRoute.authMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currency, setCurrency] = useState<PublicCurrencyCode>(readStoredCurrency);

  const loginConfig = useMemo(() => parseLoginPageConfig(publicSettings), [publicSettings]);

  const currencyRates = useMemo<Record<PublicCurrencyCode, number>>(
    () => ({
      INR: 1.0,
      USD: Number(publicSettings?.inrToUsdRate) || 0.012,
      EUR: Number(publicSettings?.inrToEurRate) || 0.011,
      PKR: Number(publicSettings?.inrToPkrRate) || 3.32,
    }),
    [publicSettings?.inrToUsdRate, publicSettings?.inrToEurRate, publicSettings?.inrToPkrRate]
  );

  const handleCurrencyChange = (next: PublicCurrencyCode) => {
    setCurrency(next);
    try {
      localStorage.setItem('smm_currency', next);
    } catch (_) {}
  };

  const formatServicePrice = (val: number | string | undefined): string => {
    const num = Number(val) || 0;
    const rate = currencyRates[currency] || 1.0;
    const converted = num * rate;
    const locale = currency === 'PKR' ? 'en-PK' : currency === 'INR' ? 'en-IN' : 'en-US';
    return `${PUBLIC_CURRENCY_SYMBOLS[currency]} ${converted.toLocaleString(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  useEffect(() => {
    const applyPublicData = (data?: Record<string, any> | null) => {
      if (!data) return;
      setPublicSettings(data);
      if (data.websiteName !== undefined) {
        setWebsiteName(data.websiteName || 'youthsmm');
      }
      if (data.websiteLogo !== undefined) {
        setWebsiteLogo(data.websiteLogo || '');
      }
      if (data.googleClientId) {
        setGoogleClientId(data.googleClientId);
      }
      if (data.googleLoginStatus) {
        setGoogleLoginStatus(data.googleLoginStatus);
      }
    };

    fetchPublicSettings().then(applyPublicData);

    const handleSettingsUpdated = () => {
      setCurrency(readStoredCurrency());
      try {
        const stored = localStorage.getItem('youthsmm_public_settings');
        if (stored) applyPublicData(JSON.parse(stored));
      } catch (_) {}
      fetchPublicSettings({ force: true }).then(applyPublicData);
    };

    window.addEventListener('youthsmm_settings_updated', handleSettingsUpdated);
    window.addEventListener('storage', handleSettingsUpdated);
    return () => {
      window.removeEventListener('youthsmm_settings_updated', handleSettingsUpdated);
      window.removeEventListener('storage', handleSettingsUpdated);
    };
  }, []);

  // Helper to reset all public modals cleanly
  const closeAllPublicModals = () => {
    setShowServicesModal(false);
    setShowBlogModal(false);
    setActiveBlogSlug(null);
    setShowAboutModal(false);
    setShowTermsModal(false);
    setShowPrivacyModal(false);
    setShowContactModal(false);
    setShowSupportModal(false);
    setShowApiModal(false);
    setShowChildPanelsModal(false);
    setShowAffiliatesModal(false);
    setIsFaqRoute(false);
    setIsNotFoundRoute(false);
    setIsLoginRoute(false);
  };

  // SEO-friendly deep-linking, search query parsing (?q=, ?category=), and popstate sync
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const applyPathFromWindow = () => {
      const rawPath = window.location.pathname || '/';
      const path = rawPath === '/' ? '/' : rawPath.toLowerCase().replace(/\/+$/, '');
      const params = new URLSearchParams(window.location.search);

      closeAllPublicModals();

      if (path === '/') {
        return;
      } else if (path === '/services') {
        const qParam = params.get('q');
        const catParam = params.get('category');
        if (qParam) setSearch(qParam);
        if (catParam) setFilterCategory(catParam);
        setShowServicesModal(true);
      } else if (path === '/blog') {
        setShowBlogModal(true);
      } else if (path.startsWith('/blog/')) {
        const slugPart = decodeURIComponent(rawPath.replace(/^\/blog\//i, '').replace(/\/+$/, ''));
        setActiveBlogSlug(slugPart || null);
        setShowBlogModal(true);
      } else if (path === '/about') {
        setShowAboutModal(true);
      } else if (path === '/terms') {
        setShowTermsModal(true);
      } else if (path === '/privacy') {
        setShowPrivacyModal(true);
      } else if (path === '/contact' || path === '/support') {
        setShowContactModal(true);
      } else if (path === '/api-docs' || path === '/api') {
        setShowApiModal(true);
      } else if (path === '/child-panels') {
        setShowChildPanelsModal(true);
      } else if (path === '/affiliates') {
        setShowAffiliatesModal(true);
      } else if (path === '/faq') {
        setIsFaqRoute(true);
        setTimeout(() => {
          const el = document.getElementById('faq-section');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 350);
      } else if (path === '/register' || path === '/signup') {
        setAuthMode('register');
      } else if (path === '/login' || path === '/signin') {
        setAuthMode('signin');
        setIsLoginRoute(true);
      } else {
        setIsNotFoundRoute(true);
      }
    };

    applyPathFromWindow();
    window.addEventListener('popstate', applyPathFromWindow);
    return () => window.removeEventListener('popstate', applyPathFromWindow);
  }, []);

  // Sync browser address bar with active modals/routes for clean SEO navigation
  useEffect(() => {
    if (typeof window === 'undefined' || !window.history) return;
    if (isNotFoundRoute) return;

    const currentPath = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';

    let targetPath: string | null = null;
    if (showServicesModal) {
      targetPath = '/services';
    } else if (showBlogModal) {
      targetPath = activeBlogSlug ? `/blog/${activeBlogSlug}` : '/blog';
    } else if (showAboutModal) {
      targetPath = '/about';
    } else if (showTermsModal) {
      targetPath = '/terms';
    } else if (showPrivacyModal) {
      targetPath = '/privacy';
    } else if (showContactModal || showSupportModal) {
      targetPath = '/contact';
    } else if (showApiModal) {
      targetPath = '/api-docs';
    } else if (showChildPanelsModal) {
      targetPath = '/child-panels';
    } else if (showAffiliatesModal) {
      targetPath = '/affiliates';
    } else if (isFaqRoute) {
      targetPath = '/faq';
    } else if (isLoginRoute) {
      targetPath = '/login';
    } else if (!['/login', '/signin', '/register', '/signup'].includes(currentPath)) {
      targetPath = '/';
    }

    if (targetPath && currentPath !== targetPath) {
      window.history.replaceState(null, '', targetPath);
    }
  }, [
    showServicesModal,
    showBlogModal,
    activeBlogSlug,
    showAboutModal,
    showTermsModal,
    showPrivacyModal,
    showContactModal,
    showSupportModal,
    showApiModal,
    showChildPanelsModal,
    showAffiliatesModal,
    isFaqRoute,
    isNotFoundRoute,
    isLoginRoute
  ]);

  // Synchronize SEO titles, descriptions, canonical URLs, and structured data per route
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const currentPath = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
    const isLoginPath = currentPath === '/login' || currentPath === '/signin';
    const isRegisterPath = currentPath === '/register' || currentPath === '/signup';

    if (isNotFoundRoute) {
      updateSeoMetadata(PAGE_SEO_REGISTRY.notFound);
      updateStructuredData(null, 'youthsmm-breadcrumb-ldjson');
      updateStructuredData(null, 'youthsmm-faq-ldjson');
    } else if (showServicesModal) {
      updateSeoMetadata(PAGE_SEO_REGISTRY.services);
      updateStructuredData(generateBreadcrumbSchema('Services', '/services'), 'youthsmm-breadcrumb-ldjson');
      updateStructuredData(null, 'youthsmm-faq-ldjson');
    } else if (showBlogModal) {
      // Article vs blog listing metadata & schema handled inside LoginModals when activeBlogSlug is resolved
      if (!activeBlogSlug) {
        updateSeoMetadata(PAGE_SEO_REGISTRY.blog);
        updateStructuredData(generateBreadcrumbSchema('Blog', '/blog'), 'youthsmm-breadcrumb-ldjson');
      }
      updateStructuredData(null, 'youthsmm-faq-ldjson');
    } else if (showAboutModal) {
      updateSeoMetadata(PAGE_SEO_REGISTRY.about);
      updateStructuredData(generateBreadcrumbSchema('About Us', '/about'), 'youthsmm-breadcrumb-ldjson');
      updateStructuredData(null, 'youthsmm-faq-ldjson');
    } else if (showTermsModal) {
      updateSeoMetadata(PAGE_SEO_REGISTRY.terms);
      updateStructuredData(generateBreadcrumbSchema('Terms of Service', '/terms'), 'youthsmm-breadcrumb-ldjson');
      updateStructuredData(null, 'youthsmm-faq-ldjson');
    } else if (showPrivacyModal) {
      updateSeoMetadata(PAGE_SEO_REGISTRY.privacy);
      updateStructuredData(generateBreadcrumbSchema('Privacy Policy', '/privacy'), 'youthsmm-breadcrumb-ldjson');
      updateStructuredData(null, 'youthsmm-faq-ldjson');
    } else if (showContactModal || showSupportModal) {
      updateSeoMetadata(PAGE_SEO_REGISTRY.contact);
      updateStructuredData(generateBreadcrumbSchema('Contact Us', '/contact'), 'youthsmm-breadcrumb-ldjson');
      updateStructuredData(null, 'youthsmm-faq-ldjson');
    } else if (showApiModal) {
      updateSeoMetadata(PAGE_SEO_REGISTRY['api-docs']);
      updateStructuredData(generateBreadcrumbSchema('API Documentation', '/api-docs'), 'youthsmm-breadcrumb-ldjson');
      updateStructuredData(null, 'youthsmm-faq-ldjson');
    } else if (showChildPanelsModal) {
      updateSeoMetadata(PAGE_SEO_REGISTRY['child-panels']);
      updateStructuredData(generateBreadcrumbSchema('Child Panels', '/child-panels'), 'youthsmm-breadcrumb-ldjson');
      updateStructuredData(null, 'youthsmm-faq-ldjson');
    } else if (showAffiliatesModal) {
      updateSeoMetadata(PAGE_SEO_REGISTRY.affiliates);
      updateStructuredData(generateBreadcrumbSchema('Affiliates', '/affiliates'), 'youthsmm-breadcrumb-ldjson');
      updateStructuredData(null, 'youthsmm-faq-ldjson');
    } else if (isFaqRoute) {
      updateSeoMetadata(PAGE_SEO_REGISTRY.faq);
      updateStructuredData(generateBreadcrumbSchema('FAQ', '/faq'), 'youthsmm-breadcrumb-ldjson');
      updateStructuredData(generateFaqSchema(), 'youthsmm-faq-ldjson');
    } else if (isLoginRoute || isLoginPath || showForgotModal) {
      updateSeoMetadata(PAGE_SEO_REGISTRY.login);
      updateStructuredData(generateBreadcrumbSchema('Login', '/login'), 'youthsmm-breadcrumb-ldjson');
      updateStructuredData(null, 'youthsmm-faq-ldjson');
    } else if (isRegisterPath) {
      updateSeoMetadata(PAGE_SEO_REGISTRY.register);
      updateStructuredData(null, 'youthsmm-breadcrumb-ldjson');
      updateStructuredData(null, 'youthsmm-faq-ldjson');
    } else {
      updateSeoMetadata(PAGE_SEO_REGISTRY.home);
      updateStructuredData(null, 'youthsmm-breadcrumb-ldjson');
      updateStructuredData(generateFaqSchema(), 'youthsmm-faq-ldjson');
    }
  }, [
    isNotFoundRoute,
    isFaqRoute,
    isLoginRoute,
    showForgotModal,
    showServicesModal,
    showBlogModal,
    activeBlogSlug,
    showAboutModal,
    showTermsModal,
    showPrivacyModal,
    showContactModal,
    showSupportModal,
    showApiModal,
    showChildPanelsModal,
    showAffiliatesModal
  ]);

  const handleOpenServicesCategory = (category: string) => {
    setIsNotFoundRoute(false);
    setFilterCategory(category);
    setSearch('');
    setShowServicesModal(true);
  };

  const handleScrollToFaq = () => {
    setIsNotFoundRoute(false);
    setIsFaqRoute(true);
    const el = document.getElementById('faq-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSelectAuthModeFromModal = (mode: 'signin' | 'register') => {
    setAuthMode(mode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoogleSignIn = () => {
    setLocalError(null);
    clearAuthError();
    setIsGoogleLoading(true);
    try {
      initiateGoogleOAuth();
    } catch (err: any) {
      setLocalError(err.message || 'Failed to initiate Google sign in.');
    } finally {
      setTimeout(() => setIsGoogleLoading(false), 2000);
    }
  };

  useEffect(() => {
    if (showServicesModal) {
      setServicesLoading(true);
      fetch(getApiUrl('/api/services/public'))
        .then((res) => safeParseResponse(res))
        .then((data) => setServices(Array.isArray(data) ? data : []))
        .catch((err) => console.error(err))
        .finally(() => setServicesLoading(false));
    }
  }, [showServicesModal]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();

    if (!email) {
      setLocalError('Please enter your email or username.');
      return;
    }

    if (!password) {
      setLocalError('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    const success = await loginLocal(email, password);
    setIsSubmitting(false);

    if (success && onLogin) {
      onLogin();
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();

    if (!name.trim()) {
      setLocalError('Please enter your full name.');
      return;
    }
    if (!email.trim()) {
      setLocalError('Please enter your email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    const success = await registerLocal(name.trim(), email.trim(), password);
    setIsSubmitting(false);

    if (success && onLogin) {
      onLogin();
    }
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail) return;
    setForgotMessage(`Password reset link sent to ${forgotEmail}. Please check your inbox or spam folder.`);
  };

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(services.map((s) => s.categoryName || 'General')))],
    [services]
  );

  const deferredSearch = useDeferredValue(search);

  const filteredServices = useMemo(() => {
    const q = deferredSearch.toLowerCase();
    return services.filter((s) => {
      const matchesSearch = !q || s.name.toLowerCase().includes(q);
      const cat = s.categoryName || 'General';
      const matchesCategory = filterCategory === 'All' || cat === filterCategory;
      return matchesSearch && matchesCategory;
    });
  }, [services, deferredSearch, filterCategory]);

  const displayError = localError || (authError ? (typeof authError === 'string' ? authError : authError.message) : null);
  const isAnyPublicModalOpen = Boolean(
    showServicesModal ||
    showBlogModal ||
    showApiModal ||
    showAboutModal ||
    showContactModal ||
    showSupportModal ||
    showChildPanelsModal ||
    showAffiliatesModal ||
    showTermsModal ||
    showPrivacyModal
  );

  return (
    <div className="min-h-screen overflow-x-clip bg-[#FAF7EE] text-stone-800 flex flex-col justify-between font-sans relative selection:bg-red-500 selection:text-white">
      {/* Accessibility Skip Link for Keyboard & Screen Reader Users */}
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Subtle Ambient Warm Highlights (Desktop/Tablet only to avoid mobile blur rasterization) */}
      <div className="hidden sm:block absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-amber-200/25 rounded-full blur-[130px] pointer-events-none" />
      <div className="hidden sm:block absolute bottom-0 right-0 w-[500px] h-[300px] bg-amber-100/30 rounded-full blur-[120px] pointer-events-none" />

      {/* Optional Admin-Configured Top Announcement Strip */}
      {loginConfig.header.showAnnouncementBar && loginConfig.header.announcementText && (
        <div className="w-full bg-gradient-to-r from-red-600 via-rose-600 to-red-600 text-white text-center px-3 py-1.5 text-[11px] sm:text-xs font-semibold z-30">
          {loginConfig.header.announcementLink ? (
            <a
              href={loginConfig.header.announcementLink}
              onClick={(e) => {
                const link = loginConfig.header.announcementLink.trim();
                if (link === '/services') {
                  e.preventDefault();
                  closeAllPublicModals();
                  setShowServicesModal(true);
                } else if (link === '/about') {
                  e.preventDefault();
                  closeAllPublicModals();
                  setShowAboutModal(true);
                } else if (link === '/blog') {
                  e.preventDefault();
                  closeAllPublicModals();
                  setShowBlogModal(true);
                } else if (link === '/contact') {
                  e.preventDefault();
                  closeAllPublicModals();
                  setShowContactModal(true);
                } else if (link === '/faq') {
                  e.preventDefault();
                  handleScrollToFaq();
                }
              }}
              target={loginConfig.header.announcementLink.startsWith('http') ? '_blank' : undefined}
              rel={loginConfig.header.announcementLink.startsWith('http') ? 'noopener noreferrer' : undefined}
              className="hover:underline inline-flex items-center justify-center gap-1.5"
            >
              <span>{loginConfig.header.announcementText}</span>
              <ArrowRight className="w-3 h-3 inline shrink-0" />
            </a>
          ) : (
            <span>{loginConfig.header.announcementText}</span>
          )}
        </div>
      )}

      {/* Top Floating Sticky Pill Navbar */}
      <header className="sticky top-2 sm:top-4 w-full max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 z-30 transition-all">
        <div className="relative bg-[#FFFDF9] sm:bg-[#FFFDF9]/98 border border-[#EAE3D2] shadow-sm hover:shadow-md rounded-2xl sm:rounded-3xl px-3 sm:px-5 py-2 sm:py-3 flex items-center justify-between gap-2">
          <ChristmasLights variant="pill" />
          {/* Brand Logo & Name */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              closeAllPublicModals();
              window.history.replaceState(null, '', '/');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-label={`${websiteName || 'YouthSMM'} Homepage`}
            className="flex items-center space-x-2.5 cursor-pointer select-none min-w-0 shrink"
          >
            {websiteLogo ? (
              <img src={websiteLogo} alt={websiteName || 'youthsmm'} width={168} height={48} fetchPriority="high" className="h-10 sm:h-12 max-w-[155px] sm:max-w-[190px] object-contain" decoding="sync" referrerPolicy="no-referrer" />
            ) : (
              <div className="max-w-[170px] sm:max-w-none overflow-hidden flex items-center">
                <AnimatedLogo size="lg" showText={true} badgeText={loginConfig.header.brandBadgeText || 'Since 2022'} />
              </div>
            )}
          </a>

          {/* Semantic Navigation Links & Menu */}
          <nav aria-label="Main Navigation" className="flex items-center space-x-1.5 sm:space-x-2">
            {loginConfig.header.showServices && (
              <a
                href="/services"
                onClick={(e) => { e.preventDefault(); closeAllPublicModals(); setShowServicesModal(true); }}
                aria-label="Browse all services catalog"
                className="hidden sm:inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-stone-700 hover:text-red-600 hover:bg-[#F5F0E4] border border-[#EAE3D2] transition-all cursor-pointer shadow-xs active:scale-95"
              >
                <Eye className="w-3.5 h-3.5 text-red-500" />
                <span>{loginConfig.header.servicesLabel || 'Services'}</span>
              </a>
            )}

            {loginConfig.header.showAbout && (
              <a
                href="/about"
                onClick={(e) => { e.preventDefault(); closeAllPublicModals(); setShowAboutModal(true); }}
                aria-label="About YouthSMM"
                className="hidden md:inline-flex items-center px-3 py-2 rounded-xl text-xs font-semibold text-stone-700 hover:text-red-600 hover:bg-[#F5F0E4] border border-[#EAE3D2] transition-all cursor-pointer shadow-xs active:scale-95"
              >
                <span>{loginConfig.header.aboutLabel || 'About Us'}</span>
              </a>
            )}

            {loginConfig.header.showApi && (
              <a
                href="/api-docs"
                onClick={(e) => { e.preventDefault(); closeAllPublicModals(); setShowApiModal(true); }}
                aria-label="API Documentation"
                className="hidden md:inline-flex items-center px-3 py-2 rounded-xl text-xs font-semibold text-stone-700 hover:text-red-600 hover:bg-[#F5F0E4] border border-[#EAE3D2] transition-all cursor-pointer shadow-xs active:scale-95"
              >
                <span>{loginConfig.header.apiLabel || 'API'}</span>
              </a>
            )}

            {loginConfig.header.showBlog && (
              <a
                href="/blog"
                onClick={(e) => { e.preventDefault(); closeAllPublicModals(); setShowBlogModal(true); }}
                aria-label="Blog & Marketing Guides"
                className="hidden lg:inline-flex items-center px-3 py-2 rounded-xl text-xs font-semibold text-stone-700 hover:text-red-600 hover:bg-[#F5F0E4] border border-[#EAE3D2] transition-all cursor-pointer shadow-xs active:scale-95"
              >
                <span>{loginConfig.header.blogLabel || 'Blog'}</span>
              </a>
            )}

            {loginConfig.header.showContact && (
              <a
                href="/contact"
                onClick={(e) => { e.preventDefault(); closeAllPublicModals(); setShowContactModal(true); }}
                aria-label="Contact YouthSMM Support"
                className="hidden lg:inline-flex items-center px-3 py-2 rounded-xl text-xs font-semibold text-stone-700 hover:text-red-600 hover:bg-[#F5F0E4] border border-[#EAE3D2] transition-all cursor-pointer shadow-xs active:scale-95"
              >
                <span>{loginConfig.header.contactLabel || 'Contact'}</span>
              </a>
            )}

            {loginConfig.header.showFaq && (
              <a
                href="/faq"
                onClick={(e) => { e.preventDefault(); handleScrollToFaq(); }}
                aria-label="Frequently Asked Questions"
                className="hidden sm:inline-flex items-center space-x-1 px-3 py-2 rounded-xl text-xs font-semibold text-stone-700 hover:text-red-600 hover:bg-[#F5F0E4] border border-[#EAE3D2] transition-all cursor-pointer shadow-xs active:scale-95"
              >
                <HelpCircle className="w-3.5 h-3.5 text-stone-500" />
                <span>{loginConfig.header.faqLabel || 'FAQ'}</span>
              </a>
            )}

            {loginConfig.header.showTelegram && (
              <a
                href={loginConfig.header.telegramUrl || 'https://t.me/securesmmtursted'}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Visit Telegram Support Channel (opens in new tab)"
                className="hidden sm:inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-stone-700 hover:text-sky-600 hover:bg-[#F5F0E4] border border-[#EAE3D2] transition-all shadow-xs active:scale-95"
              >
                <Send className="w-3.5 h-3.5 text-sky-500" />
                <span>{loginConfig.header.telegramLabel || 'Telegram'}</span>
              </a>
            )}

            {loginConfig.header.showLogin && (
              <a
                href="/login"
                onClick={(e) => {
                  e.preventDefault();
                  closeAllPublicModals();
                  setAuthMode('signin');
                  setIsLoginRoute(true);
                  document.getElementById('auth-form-card')?.scrollIntoView({ behavior: 'smooth' });
                }}
                aria-label="Sign in to YouthSMM"
                className="hidden xl:inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-all cursor-pointer shadow-xs active:scale-95"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{loginConfig.header.loginLabel || 'Login'}</span>
              </a>
            )}

            {/* Hamburger Menu Toggle */}
            <button
              type="button"
              onClick={() => setShowMenuDrawer(!showMenuDrawer)}
              aria-expanded={showMenuDrawer}
              aria-label={showMenuDrawer ? 'Close navigation menu' : 'Open navigation menu'}
              className="p-2 sm:p-2.5 rounded-xl border border-[#EAE3D2] hover:bg-[#F5F0E4] text-stone-700 transition-colors cursor-pointer active:scale-95 shadow-sm min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              {showMenuDrawer ? <X className="w-5 h-5 text-stone-800" /> : <Menu className="w-5 h-5 text-stone-800" />}
            </button>
          </nav>
        </div>

        {/* Mobile Backdrop */}
        {showMenuDrawer && (
          <div
            className="fixed inset-0 z-35 bg-black/35 transition-opacity sm:hidden"
            onClick={() => setShowMenuDrawer(false)}
          />
        )}

        {/* Dropdown Navigation Drawer */}
        {showMenuDrawer && (
          <div
            className="mt-2 bg-[#FFFDF9] sm:bg-[#FFFDF9]/95 sm:backdrop-blur-lg border border-[#EAE3D2] rounded-2xl shadow-2xl p-3 flex flex-col space-y-1 text-sm font-medium z-40 relative animate-ui-fade-up"
          >
              {/* Quick Auth Switchers */}
              <div className="grid grid-cols-2 gap-2 pb-2 border-b border-[#EAE3D2]">
                <a
                  href="/login"
                  onClick={(e) => {
                    e.preventDefault();
                    closeAllPublicModals();
                    setAuthMode('signin');
                    setShowMenuDrawer(false);
                    document.getElementById('auth-form-card')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="py-2.5 px-3 rounded-xl bg-[#F5F0E4] hover:bg-red-50 hover:text-red-600 text-stone-800 font-bold text-xs flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5 text-red-500" />
                  <span>Sign In</span>
                </a>
                <a
                  href="/register"
                  onClick={(e) => {
                    e.preventDefault();
                    closeAllPublicModals();
                    setAuthMode('register');
                    setShowMenuDrawer(false);
                    document.getElementById('auth-form-card')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="py-2.5 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs flex items-center justify-center space-x-1.5 transition-colors cursor-pointer shadow-xs"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Create Account</span>
                </a>
              </div>

              <a
                href="/services"
                onClick={(e) => {
                  e.preventDefault();
                  closeAllPublicModals();
                  setShowServicesModal(true);
                  setShowMenuDrawer(false);
                }}
                className="flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl hover:bg-[#F5F0E4] hover:text-red-600 text-stone-700 transition-all text-left cursor-pointer min-h-[44px]"
              >
                <Eye className="w-4 h-4 text-red-500" />
                <span>Browse Services List</span>
              </a>

              <a
                href="/about"
                onClick={(e) => {
                  e.preventDefault();
                  closeAllPublicModals();
                  setShowAboutModal(true);
                  setShowMenuDrawer(false);
                }}
                className="flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl hover:bg-[#F5F0E4] hover:text-red-600 text-stone-700 transition-all text-left cursor-pointer min-h-[44px]"
              >
                <Users className="w-4 h-4 text-purple-500" />
                <span>About Us</span>
              </a>

              <a
                href="/api-docs"
                onClick={(e) => {
                  e.preventDefault();
                  closeAllPublicModals();
                  setShowApiModal(true);
                  setShowMenuDrawer(false);
                }}
                className="flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl hover:bg-[#F5F0E4] hover:text-red-600 text-stone-700 transition-all text-left cursor-pointer min-h-[44px]"
              >
                <Zap className="w-4 h-4 text-amber-500" />
                <span>API Documentation</span>
              </a>

              <a
                href="/blog"
                onClick={(e) => {
                  e.preventDefault();
                  closeAllPublicModals();
                  setShowBlogModal(true);
                  setShowMenuDrawer(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl hover:bg-[#F5F0E4] hover:text-red-600 text-stone-700 transition-all text-left cursor-pointer min-h-[44px]"
              >
                <FileText className="w-4 h-4 text-rose-500" />
                <span>Growth Blog & Insights</span>
              </a>

              <a
                href="/child-panels"
                onClick={(e) => {
                  e.preventDefault();
                  closeAllPublicModals();
                  setShowChildPanelsModal(true);
                  setShowMenuDrawer(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl hover:bg-[#F5F0E4] hover:text-red-600 text-stone-700 transition-all text-left cursor-pointer min-h-[44px]"
              >
                <Layers className="w-4 h-4 text-teal-500" />
                <span>Reseller Child Panels</span>
              </a>

              <a
                href="/faq"
                onClick={(e) => {
                  e.preventDefault();
                  setShowMenuDrawer(false);
                  handleScrollToFaq();
                }}
                className="flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl hover:bg-[#F5F0E4] hover:text-red-600 text-stone-700 transition-all text-left cursor-pointer min-h-[44px]"
              >
                <HelpCircle className="w-4 h-4 text-emerald-500" />
                <span>Frequently Asked Questions</span>
              </a>

              <a
                href="/contact"
                onClick={(e) => {
                  e.preventDefault();
                  closeAllPublicModals();
                  setShowContactModal(true);
                  setShowMenuDrawer(false);
                }}
                className="flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl hover:bg-[#F5F0E4] hover:text-red-600 text-stone-700 transition-all text-left cursor-pointer min-h-[44px]"
              >
                <Send className="w-4 h-4 text-red-500" />
                <span>24/7 Customer Support</span>
              </a>

              <a
                href={loginConfig.header.telegramUrl || 'https://t.me/securesmmtursted'}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl hover:bg-[#F5F0E4] hover:text-red-600 text-stone-700 transition-all text-left cursor-pointer min-h-[44px]"
              >
                <Send className="w-4 h-4 text-sky-500" />
                <span>{loginConfig.header.telegramLabel || 'Telegram'} Support Channel</span>
              </a>

              <button
                type="button"
                onClick={() => {
                  closeAllPublicModals();
                  setShowForgotModal(true);
                  setShowMenuDrawer(false);
                }}
                className="flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl hover:bg-[#F5F0E4] hover:text-red-600 text-stone-700 transition-all text-left cursor-pointer min-h-[44px]"
              >
                <Lock className="w-4 h-4 text-amber-500" />
                <span>Forgot Password?</span>
              </button>
            </div>
        )}
      </header>

      {/* Main Content Area: 2-Column Responsive Layout (Desktop) / Stacking (Mobile) */}
      <main id="main-content" tabIndex={-1} className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 z-10 box-border focus:outline-none">
        {isNotFoundRoute ? (
          <section className="max-w-2xl mx-auto my-8 sm:my-14 bg-[#FFFDF9] border border-[#EAE3D2] rounded-3xl shadow-xl p-6 sm:p-10 text-center space-y-5">
            <div className="inline-flex items-center px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-600 text-xs font-mono font-bold uppercase tracking-wider">
              404 &middot; Page Not Found
            </div>
            <h1 className="text-2xl sm:text-4xl font-black text-stone-900 font-display tracking-tight">
              We couldn&apos;t find that page
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed max-w-md mx-auto">
              The URL you requested may have moved or is no longer available. Explore our active YouthSMM public pages below:
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  closeAllPublicModals();
                  window.history.replaceState(null, '', '/');
                }}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-md transition-all"
              >
                Go to Homepage
              </a>
              <a
                href="/services"
                onClick={(e) => {
                  e.preventDefault();
                  closeAllPublicModals();
                  setShowServicesModal(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#F5F0E4] hover:bg-red-50 text-stone-800 hover:text-red-600 border border-[#EAE3D2] text-xs font-bold transition-all"
              >
                Browse Services
              </a>
              <a
                href="/api-docs"
                onClick={(e) => {
                  e.preventDefault();
                  closeAllPublicModals();
                  setShowApiModal(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#F5F0E4] hover:bg-red-50 text-stone-800 hover:text-red-600 border border-[#EAE3D2] text-xs font-bold transition-all"
              >
                API Documentation
              </a>
              <a
                href="/blog"
                onClick={(e) => {
                  e.preventDefault();
                  closeAllPublicModals();
                  setShowBlogModal(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#F5F0E4] hover:bg-red-50 text-stone-800 hover:text-red-600 border border-[#EAE3D2] text-xs font-bold transition-all"
              >
                Read Blog
              </a>
              <a
                href="/contact"
                onClick={(e) => {
                  e.preventDefault();
                  closeAllPublicModals();
                  setShowContactModal(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#F5F0E4] hover:bg-red-50 text-stone-800 hover:text-red-600 border border-[#EAE3D2] text-xs font-bold transition-all"
              >
                Contact Us
              </a>
            </div>
          </section>
        ) : isAnyPublicModalOpen ? (
          showServicesModal ? (
            <section aria-labelledby="services-catalog-modal-title" className="w-full max-w-5xl mx-auto bg-[#FFFDF9] border border-[#EAE3D2] rounded-3xl overflow-hidden shadow-xl text-left">
              <nav aria-label="Breadcrumb" className="px-4 sm:px-6 pt-3 pb-2.5 flex items-center justify-between gap-2 text-[11px] text-stone-500 font-medium border-b border-[#EAE3D2] bg-[#FAF7EE]/70">
                <div className="flex items-center space-x-1.5">
                  <a href="/" onClick={(e) => { e.preventDefault(); setShowServicesModal(false); }} className="hover:text-red-600 transition-colors cursor-pointer font-semibold">Home</a>
                  <span aria-hidden="true">/</span>
                  <span className="text-stone-800 font-bold">Services</span>
                </div>
                <a
                  href="/"
                  onClick={(e) => { e.preventDefault(); setShowServicesModal(false); }}
                  className="text-xs font-bold text-red-600 hover:underline"
                >
                  &larr; Back to Home
                </a>
              </nav>

              <div className="p-5 sm:p-7 border-b border-[#EAE3D2] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <h1 id="services-catalog-modal-title" className="text-xl sm:text-2xl font-black text-stone-900 font-display tracking-tight">
                    Services &amp; Wholesale SMM Pricing Catalog
                  </h1>
                  <p className="text-xs sm:text-sm text-stone-600 max-w-2xl leading-relaxed">
                    Browse {services.length > 0 ? `${filteredServices.length} live` : 'automated'} social media growth services across Instagram, YouTube, Telegram, Facebook, TikTok, and Spotify with transparent min/max limits and per-1K wholesale rates.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    aria-label="Select currency"
                    value={currency}
                    onChange={(e) => handleCurrencyChange(e.target.value as PublicCurrencyCode)}
                    className="px-3 py-2.5 rounded-xl bg-[#FAF7EE] border border-[#EAE3D2] text-stone-800 text-xs font-bold cursor-pointer focus:outline-none focus:border-red-500 min-h-[40px]"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="PKR">PKR (₨)</option>
                  </select>
                  <a
                    href="/login"
                    onClick={(e) => {
                      e.preventDefault();
                      closeAllPublicModals();
                      setAuthMode('signin');
                      setIsLoginRoute(true);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-all shadow-sm whitespace-nowrap"
                  >
                    Sign In to Order
                  </a>
                </div>
              </div>

              <div className="p-4 sm:p-5 bg-[#FAF7EE] border-b border-[#EAE3D2] flex flex-col md:flex-row gap-3 items-center">
                <div className="w-full md:flex-1 relative">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    aria-label="Search active services"
                    placeholder="Search active services (Instagram, YouTube, Telegram...)..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#EAE3D2] text-base sm:text-xs text-stone-900 placeholder-stone-400 focus:outline-none focus:border-red-500 transition-colors shadow-sm min-h-[44px]"
                  />
                </div>

                <div className="flex gap-1.5 overflow-x-auto touch-scroll-x max-w-full pb-1 no-scrollbar self-start md:self-center">
                  {categories.map((cat, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setFilterCategory(cat)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer min-h-[44px] ${
                        filterCategory === cat
                          ? 'bg-red-600 text-white shadow-sm'
                          : 'bg-white hover:bg-[#F5F0E4] text-stone-600 border border-[#EAE3D2]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 sm:p-6 space-y-5">
                {servicesLoading && services.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <div className="w-7 h-7 border-2 border-red-600 border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs text-stone-500 font-medium">Loading live wholesale SMM services catalog...</p>
                  </div>
                ) : (
                  <>
                    {/* Mobile Card List */}
                    <div className="md:hidden space-y-2.5">
                      {filteredServices.length > 0 ? (
                        filteredServices.slice(0, visiblePublicServicesCount).map((srv) => (
                          <div key={srv.id} className="content-auto p-3.5 rounded-2xl border border-[#EAE3D2] bg-white space-y-1.5 shadow-2xs">
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-[11px] font-mono font-bold text-red-600">#{srv.id}</span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {clampDiscountPercent(srv.discountPercent) > 0 && (
                                  <>
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 text-[9px] font-black">
                                      {formatDiscountLabel(srv.discountPercent)}
                                    </span>
                                    <span className="text-[11px] font-mono text-stone-400 line-through tabular-nums">
                                      {formatServicePrice(srv.pricePerThousand)}
                                    </span>
                                  </>
                                )}
                                <span className="text-sm font-mono font-bold text-emerald-600 tabular-nums">
                                  {formatServicePrice(getDiscountedRate(srv.pricePerThousand, srv.discountPercent))} / 1K
                                </span>
                              </div>
                            </div>
                            <div className="text-xs font-semibold text-stone-900 leading-snug break-words">{srv.name}</div>
                            {srv.description && (
                              <div className="text-[11px] text-stone-500 line-clamp-2">{srv.description}</div>
                            )}
                            <div className="text-[11px] text-stone-500 font-mono tabular-nums pt-0.5">
                              Min {srv.minAmount} · Max {srv.maxAmount}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-10 text-stone-500 font-mono text-xs">
                          No matching services found for &ldquo;{search}&rdquo;.
                        </div>
                      )}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block rounded-2xl border border-[#EAE3D2] overflow-x-auto touch-scroll-x shadow-sm">
                      <table className="w-full text-left border-collapse min-w-[500px]">
                        <thead>
                          <tr className="border-b border-[#EAE3D2] bg-[#FAF7EE] text-stone-600 text-xs font-bold uppercase tracking-wider">
                            <th className="px-4 py-3">ID</th>
                            <th className="px-4 py-3">Service Name</th>
                            <th className="px-4 py-3 text-right">Price per 1k</th>
                            <th className="px-4 py-3 text-center">Min / Max</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EAE3D2] text-xs">
                          {filteredServices.length > 0 ? (
                            filteredServices.slice(0, visiblePublicServicesCount).map((srv) => (
                              <tr key={srv.id} className="content-auto hover:bg-[#FAF7EE]/60 transition-colors">
                                <td className="px-4 py-3 text-stone-400 font-mono tabular-nums">#{srv.id}</td>
                                <td className="px-4 py-3">
                                  <div className="font-semibold text-stone-900">{srv.name}</div>
                                  {srv.description && (
                                    <div className="text-[10px] text-stone-500 mt-0.5">{srv.description}</div>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-right font-mono font-bold text-emerald-600 tabular-nums whitespace-nowrap">
                                  {clampDiscountPercent(srv.discountPercent) > 0 ? (
                                    <div className="flex flex-col items-end">
                                      <div className="flex items-center gap-1.5">
                                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 text-[9px] font-black">
                                          {formatDiscountLabel(srv.discountPercent)}
                                        </span>
                                        <span className="text-[11px] text-stone-400 line-through font-semibold">
                                          {formatServicePrice(srv.pricePerThousand)}
                                        </span>
                                      </div>
                                      <span>{formatServicePrice(getDiscountedRate(srv.pricePerThousand, srv.discountPercent))}</span>
                                    </div>
                                  ) : (
                                    formatServicePrice(srv.pricePerThousand)
                                  )}
                                </td>
                                <td className="px-4 py-3 text-center text-stone-500 font-mono tabular-nums">
                                  {srv.minAmount} / {srv.maxAmount}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={4} className="text-center py-10 text-stone-500 font-mono">
                                No matching services found.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {filteredServices.length > visiblePublicServicesCount && (
                      <div className="pt-2 flex justify-center">
                        <button
                          type="button"
                          onClick={() => setVisiblePublicServicesCount((prev) => prev + 50)}
                          className="w-full sm:w-auto px-5 py-2.5 min-h-[42px] rounded-xl bg-white hover:bg-[#F5F0E4] border border-[#EAE3D2] text-stone-800 text-xs font-bold cursor-pointer transition-colors"
                        >
                          Load More Services ({filteredServices.length - visiblePublicServicesCount} remaining)
                        </button>
                      </div>
                    )}
                  </>
                )}

                {/* Semantic Platform & Reseller Highlights for Visitors & Crawlers */}
                <div className="pt-4 border-t border-[#EAE3D2] grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-stone-600">
                  <div className="p-4 rounded-2xl bg-[#FAF7EE] border border-[#EAE3D2] space-y-1">
                    <h2 className="font-bold text-stone-900 text-sm">Supported Social Media Platforms</h2>
                    <p className="leading-relaxed">
                      Instagram followers, Reels views &amp; story engagement, YouTube high-retention watch hours &amp; subscribers, Telegram channel members &amp; post views, TikTok, Facebook, and Spotify campaigns.
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#FAF7EE] border border-[#EAE3D2] space-y-1">
                    <h2 className="font-bold text-stone-900 text-sm">Reseller API &amp; Child Panel Ready</h2>
                    <p className="leading-relaxed">
                      Every active service syncs cleanly with our <a href="/api-docs" onClick={(e) => { e.preventDefault(); closeAllPublicModals(); setShowApiModal(true); }} className="text-red-600 font-semibold hover:underline">REST API v2</a> and white-label <a href="/child-panels" onClick={(e) => { e.preventDefault(); closeAllPublicModals(); setShowChildPanelsModal(true); }} className="text-red-600 font-semibold hover:underline">Child Panels</a> with instant UPI QR deposits.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          ) : (
            <Suspense
              fallback={
                <div className="w-full max-w-4xl mx-auto py-16 text-center text-xs text-stone-500 font-medium">
                  Loading page...
                </div>
              }
            >
              <LoginModals
                inlinePage={true}
                showAboutModal={showAboutModal}
                setShowAboutModal={setShowAboutModal}
                showBlogModal={showBlogModal}
                setShowBlogModal={(open) => {
                  setShowBlogModal(open);
                  if (!open) setActiveBlogSlug(null);
                }}
                activeBlogSlug={activeBlogSlug}
                onSelectBlogSlug={setActiveBlogSlug}
                showApiModal={showApiModal}
                setShowApiModal={setShowApiModal}
                showChildPanelsModal={showChildPanelsModal}
                setShowChildPanelsModal={setShowChildPanelsModal}
                showAffiliatesModal={showAffiliatesModal}
                setShowAffiliatesModal={setShowAffiliatesModal}
                showTermsModal={showTermsModal}
                setShowTermsModal={setShowTermsModal}
                showPrivacyModal={showPrivacyModal}
                setShowPrivacyModal={setShowPrivacyModal}
                showContactModal={showContactModal}
                setShowContactModal={setShowContactModal}
                showSupportModal={showSupportModal}
                setShowSupportModal={setShowSupportModal}
                websiteName={websiteName}
                customTerms={publicSettings?.termsOfService}
                customPrivacy={publicSettings?.privacyPolicy}
                onSelectAuthMode={handleSelectAuthModeFromModal}
              />
            </Suspense>
          )
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-x-8 lg:gap-x-12 gap-y-6 md:gap-y-7 items-center">
          
          {/* ========================================================================= */}
          {/* LEFT SIDE TOP: HERO SECTION (Mobile order: 1, Desktop: Top-Left) */}
          {/* ========================================================================= */}
          <div
            className={`order-1 md:order-none md:col-span-6 lg:col-span-7 md:col-start-1 md:row-start-1 ${loginConfig.main.showLiveTicker ? 'md:self-end' : 'md:self-center'} flex flex-col space-y-5 sm:space-y-6 text-left`}
          >
            {isLoginRoute ? (
              <>
                <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-[#F5EFE0] border border-[#E0D5BE] text-red-600 shadow-xs self-start">
                  <LogIn className="w-3.5 h-3.5 text-[#ef1b1b]" />
                  <span className="text-[11px] sm:text-xs font-black uppercase tracking-wider font-mono">
                    RESELLER PORTAL ACCESS
                  </span>
                </div>

                <h2 className="text-2xl sm:text-4xl lg:text-5xl font-bold text-stone-900 tracking-tight leading-[1.16] font-display break-words">
                  Welcome Back to{' '}
                  <span className="text-[#ef1b1b]">{websiteName || 'YouthSMM'} Portal</span>
                </h2>

                <p className="text-xs sm:text-base text-stone-600 leading-relaxed font-normal max-w-xl">
                  Sign in to manage active Instagram, YouTube, Telegram, and Spotify orders, fund your wallet via instant UPI QR or Binance Pay, generate REST API keys, and track live campaign progress 24/7.
                </p>

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-stone-700 font-medium max-w-xl">
                  <li className="flex items-center space-x-2 p-2.5 rounded-xl bg-[#FFFDF9] border border-[#EAE3D2]">
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Real-time order tracking &amp; refills</span>
                  </li>
                  <li className="flex items-center space-x-2 p-2.5 rounded-xl bg-[#FFFDF9] border border-[#EAE3D2]">
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Auto UPI QR &amp; crypto wallet top-up</span>
                  </li>
                </ul>

                <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs font-bold">
                  <a
                    href="/services"
                    onClick={(e) => { e.preventDefault(); closeAllPublicModals(); setShowServicesModal(true); }}
                    className="px-4 py-2.5 rounded-xl bg-[#FFFDF9] hover:bg-[#F5F0E4] border border-[#EAE3D2] text-stone-800 transition-all"
                  >
                    Browse Services
                  </a>
                  <a
                    href="/child-panels"
                    onClick={(e) => { e.preventDefault(); closeAllPublicModals(); setShowChildPanelsModal(true); }}
                    className="px-4 py-2.5 rounded-xl bg-[#FFFDF9] hover:bg-[#F5F0E4] border border-[#EAE3D2] text-stone-800 transition-all"
                  >
                    Child Panels
                  </a>
                  <a
                    href="/blog"
                    onClick={(e) => { e.preventDefault(); closeAllPublicModals(); setShowBlogModal(true); }}
                    className="px-4 py-2.5 rounded-xl bg-[#FFFDF9] hover:bg-[#F5F0E4] border border-[#EAE3D2] text-stone-800 transition-all"
                  >
                    Growth Blog
                  </a>
                </div>
              </>
            ) : (
              <>
                {/* 2. Badge: MAIN SMM PROVIDER */}
                {loginConfig.main.showHeroBadge && (
                  <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-[#F5EFE0] border border-[#E0D5BE] text-red-600 shadow-xs self-start">
                    <span className="w-2 h-2 rounded-full bg-[#ef1b1b] animate-pulse" />
                    <span className="text-[11px] sm:text-xs font-black uppercase tracking-wider font-mono">
                      {loginConfig.main.heroBadgeText || 'MAIN SMM PROVIDER'}
                    </span>
                  </div>
                )}

                {/* 3. Heading (single semantic H1 on Homepage; steps down when dedicated /faq subpage owns H1) */}
                {isFaqRoute ? (
                  <p className="text-[1.7rem] sm:text-4xl lg:text-5xl font-bold text-stone-900 tracking-tight leading-[1.16] sm:leading-[1.12] font-display break-words">
                    {loginConfig.main.heroHeadlineLine1}
                    <br />
                    <span className="text-[#ef1b1b]">{loginConfig.main.heroHeadlineLine2}</span>
                  </p>
                ) : (
                  <h1 className="text-[1.7rem] sm:text-4xl lg:text-5xl font-bold text-stone-900 tracking-tight leading-[1.16] sm:leading-[1.12] font-display break-words">
                    {loginConfig.main.heroHeadlineLine1}
                    <br />
                    <span className="text-[#ef1b1b]">{loginConfig.main.heroHeadlineLine2}</span>
                  </h1>
                )}

                {/* 4. Description */}
                <p className="text-xs sm:text-base text-stone-600 leading-relaxed font-normal max-w-xl">
                  {loginConfig.main.heroDescription}
                </p>

                {/* 5 & 6. Two Buttons */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  {/* Red Button: Create Account */}
                  <button
                    type="button"
                    id="hero-create-account-btn"
                    onClick={() => {
                      setAuthMode('register');
                      setLocalError(null);
                      clearAuthError();
                      document.getElementById('auth-form-card')?.scrollIntoView({ behavior: 'smooth' });
                      setTimeout(() => {
                        const el = document.getElementById('register-name-input') as HTMLInputElement | null;
                        el?.focus();
                      }, 200);
                    }}
                    className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-bold text-sm shadow-lg shadow-red-500/25 transition-all cursor-pointer flex items-center justify-center space-x-2 active:scale-[0.99]"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{loginConfig.main.primaryCtaText || 'Create Account'}</span>
                  </button>

                  {/* Cream Link: Browse all services */}
                  {loginConfig.main.showSecondaryCta && (
                    <a
                      href="/services"
                      onClick={(e) => { e.preventDefault(); closeAllPublicModals(); setShowServicesModal(true); }}
                      className="px-6 py-3.5 rounded-2xl bg-[#FFFDF9] hover:bg-[#F5F0E4] border border-[#EAE3D2] text-stone-800 font-bold text-sm shadow-xs transition-all cursor-pointer flex items-center justify-center space-x-2 hover:border-[#D8CEB9] active:scale-[0.99]"
                    >
                      <span>{loginConfig.main.secondaryCtaText || 'Browse all services'}</span>
                      <ArrowRight className="w-4 h-4 text-stone-500" />
                    </a>
                  )}
                </div>
              </>
            )}
          </div>

          {/* 7. Live-order/service ticker (Mobile order: 3 below login box, Desktop: Bottom-Left) */}
          {loginConfig.main.showLiveTicker && (
            <div className="order-3 md:order-none md:col-span-6 lg:col-span-7 md:col-start-1 md:row-start-2 md:self-start pt-0 md:pt-1">
              <LoginLiveTicker
                title={loginConfig.main.liveTickerTitle}
                badgeText={loginConfig.main.liveTickerBadge}
              />
            </div>
          )}

          {/* ========================================================================= */}
          {/* RIGHT SIDE: AUTHENTICATION FORM + RATING (Mobile order: 2, Desktop: Right Col) */}
          {/* ========================================================================= */}
          <div
            id="auth-form-card"
            className="order-2 md:order-none md:col-span-6 lg:col-span-5 md:col-start-7 lg:col-start-8 md:row-start-1 md:row-span-2 w-full flex flex-col items-center space-y-4"
          >
            {/* 8. Existing Sign In/Register Form Card */}
            <div className="w-full bg-[#FFFDF9] rounded-3xl border border-[#EAE3D2] shadow-xl shadow-stone-300/30 p-4 sm:p-8 relative">
              {/* Segmented Tab Switcher */}
              <div role="tablist" aria-label="Authentication mode" className="grid grid-cols-2 bg-[#F5F0E4] p-1.5 rounded-2xl border border-[#EAE3D2] mb-6 gap-1">
                <button
                  id="tab-signin"
                  role="tab"
                  aria-selected={authMode === 'signin'}
                  aria-controls="panel-signin"
                  type="button"
                  onClick={() => {
                    setAuthMode('signin');
                    setLocalError(null);
                    clearAuthError();
                  }}
                  className={`py-2.5 px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-center space-x-1.5 min-h-[44px] whitespace-nowrap ${
                    authMode === 'signin'
                      ? 'bg-red-600 text-white shadow-md shadow-red-500/20'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <span>{loginConfig.main.signInTabLabel || 'Sign in'}</span>
                </button>

                <button
                  id="tab-register"
                  role="tab"
                  aria-selected={authMode === 'register'}
                  aria-controls="panel-register"
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setLocalError(null);
                    clearAuthError();
                  }}
                  className={`py-2.5 px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-center space-x-1.5 min-h-[44px] whitespace-nowrap ${
                    authMode === 'register'
                      ? 'bg-red-600 text-white shadow-md shadow-red-500/20'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <span>{loginConfig.main.registerTabLabel || 'Register'}</span>
                </button>
              </div>

              {/* Card Headings */}
              <div className="text-left mb-6">
                {isLoginRoute ? (
                  <h1 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">
                    {loginConfig.main.signInRouteHeading || 'Sign In to Your Account'}
                  </h1>
                ) : (
                  <h2 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">
                    {authMode === 'signin'
                      ? (loginConfig.main.signInHeading || 'Welcome back')
                      : (loginConfig.main.registerHeading || 'Create an account')}
                  </h2>
                )}
                <p className="text-xs sm:text-sm text-stone-500 mt-1">
                  {authMode === 'signin'
                    ? (loginConfig.main.signInSubtitle || 'Sign in to manage your orders')
                    : (loginConfig.main.registerSubtitle || 'Join thousands of active resellers today')}
                </p>
              </div>

              {/* Error Banner */}
              {displayError && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center space-x-2 text-left">
                  <span className="font-semibold">{displayError}</span>
                </div>
              )}

              {/* Direct Form: Sign In */}
              {authMode === 'signin' ? (
                <form id="panel-signin" role="tabpanel" aria-labelledby="tab-signin" onSubmit={handleSignIn} className="space-y-4 text-left">
                  {/* Username or Email */}
                  <div className="space-y-1.5">
                    <label htmlFor="signin-email" className="text-[11px] font-bold text-stone-700 uppercase tracking-wider block">
                      Username or Email
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                      <input
                        id="signin-email"
                        type="text"
                        autoComplete="username"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Your username"
                        className="w-full pl-10 pr-4 py-3 rounded-xl bg-white border border-[#EAE3D2] text-stone-900 placeholder-stone-400 focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none text-base sm:text-sm min-h-[44px] transition-all shadow-sm"
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div className="space-y-1.5">
                    <label htmlFor="signin-password" className="text-[11px] font-bold text-stone-700 uppercase tracking-wider block">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                      <input
                        id="signin-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-10 pr-12 py-3 rounded-xl bg-white border border-[#EAE3D2] text-stone-900 placeholder-stone-400 focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none text-base sm:text-sm min-h-[44px] transition-all shadow-sm font-mono"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-1 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Remember Me */}
                  <div className="flex items-center space-x-2 pt-0.5">
                    <input
                      type="checkbox"
                      id="rememberMe"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded text-red-600 focus:ring-red-500 border-[#EAE3D2] cursor-pointer"
                    />
                    <label htmlFor="rememberMe" className="text-xs text-stone-600 select-none cursor-pointer font-medium">
                      Remember me
                    </label>
                  </div>

                  {/* Red Primary Sign In Action Button */}
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-bold text-sm shadow-lg shadow-red-500/25 transition-all cursor-pointer flex items-center justify-center space-x-2 disabled:opacity-50 active:scale-[0.99] min-h-[44px]"
                  >
                    {isSubmitting ? (
                      <span>Authenticating...</span>
                    ) : (
                      <>
                        <LogIn className="w-4 h-4" />
                        <span>{loginConfig.main.signInButtonText || 'Sign in'}</span>
                      </>
                    )}
                  </button>
                </form>
              ) : (
                /* Direct Form: Sign Up / Register */
                <form id="panel-register" role="tabpanel" aria-labelledby="tab-register" onSubmit={handleSignUp} className="space-y-4 text-left">
                  {/* Full Name */}
                  <div className="space-y-1.5">
                    <label htmlFor="register-name-input" className="text-[11px] font-bold text-stone-700 uppercase tracking-wider block">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                      <input
                        type="text"
                        id="register-name-input"
                        autoComplete="name"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your Full Name"
                        className="w-full pl-10 pr-4 py-3 rounded-xl bg-white border border-[#EAE3D2] text-stone-900 placeholder-stone-400 focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none text-base sm:text-sm min-h-[44px] transition-all shadow-sm"
                      />
                    </div>
                  </div>

                  {/* Username or Email */}
                  <div className="space-y-1.5">
                    <label htmlFor="register-email" className="text-[11px] font-bold text-stone-700 uppercase tracking-wider block">
                      Username or Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                      <input
                        id="register-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@example.com"
                        className="w-full pl-10 pr-4 py-3 rounded-xl bg-white border border-[#EAE3D2] text-stone-900 placeholder-stone-400 focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none text-base sm:text-sm min-h-[44px] transition-all shadow-sm"
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div className="space-y-1.5">
                    <label htmlFor="register-password" className="text-[11px] font-bold text-stone-700 uppercase tracking-wider block">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                      <input
                        id="register-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-10 pr-12 py-3 rounded-xl bg-white border border-[#EAE3D2] text-stone-900 placeholder-stone-400 focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none text-base sm:text-sm min-h-[44px] transition-all shadow-sm font-mono"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-1 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Confirm Password */}
                  <div className="space-y-1.5">
                    <label htmlFor="register-confirm-password" className="text-[11px] font-bold text-stone-700 uppercase tracking-wider block">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                      <input
                        id="register-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-10 pr-4 py-3 rounded-xl bg-white border border-[#EAE3D2] text-stone-900 placeholder-stone-400 focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none text-base sm:text-sm min-h-[44px] transition-all shadow-sm font-mono"
                      />
                    </div>
                  </div>

                  {/* Red Primary Register Action Button */}
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-bold text-sm shadow-lg shadow-red-500/25 transition-all cursor-pointer flex items-center justify-center space-x-2 disabled:opacity-50 active:scale-[0.99] min-h-[44px]"
                  >
                    {isSubmitting ? (
                      <span>Creating Account...</span>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4" />
                        <span>{loginConfig.main.registerButtonText || 'Create Account'}</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* Divider */}
              <div className="my-5 flex items-center space-x-3">
                <div className="flex-1 h-[1px] bg-[#EAE3D2]" />
                <span className="text-xs text-stone-400 font-medium">or</span>
                <div className="flex-1 h-[1px] bg-[#EAE3D2]" />
              </div>

              {/* Google Sign In Button */}
              {googleLoginStatus !== 'disabled' && (
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isGoogleLoading || isSubmitting}
                  className="w-full py-3 px-4 rounded-xl border border-[#EAE3D2] bg-[#FFFDF9] hover:bg-[#F5F0E4] text-stone-800 font-semibold text-xs shadow-sm transition-all cursor-pointer flex items-center justify-center space-x-2.5 disabled:opacity-50 active:scale-[0.99]"
                >
                  {isGoogleLoading ? (
                    <span className="flex items-center space-x-2">
                      <div className="w-3.5 h-3.5 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
                      <span>Connecting with Google...</span>
                    </span>
                  ) : (
                    <>
                      <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.34 24 12 24z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.04 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                        />
                      </svg>
                      <span>Continue with Google</span>
                    </>
                  )}
                </button>
              )}

              {/* Bottom Links: Forgot Password · Create Account / Sign In */}
              <div className="mt-6 flex items-center flex-wrap justify-center gap-x-2 gap-y-1.5 text-xs font-semibold">
                {authMode === 'signin' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowForgotModal(true)}
                      className="text-red-600 hover:text-red-700 hover:underline cursor-pointer"
                    >
                      {loginConfig.main.forgotPasswordText || 'Forgot password?'}
                    </button>
                    <span className="text-stone-400">&middot;</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('register');
                        setLocalError(null);
                        clearAuthError();
                      }}
                      className="text-red-600 hover:text-red-700 hover:underline cursor-pointer"
                    >
                      {loginConfig.main.primaryCtaText || 'Create account'}
                    </button>
                  </>
                ) : (
                  <>
                    <span className="text-stone-500">Already have an account?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('signin');
                        setLocalError(null);
                        clearAuthError();
                      }}
                      className="text-red-600 hover:text-red-700 hover:underline cursor-pointer"
                    >
                      {loginConfig.main.signInTabLabel || 'Sign in'}
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* 9. Existing Trustpilot Review Badge & Metrics */}
            {loginConfig.main.showTrustpilot && (
              <div className="flex flex-col items-center space-y-2 text-center w-full pt-1">
                <div className="flex items-center space-x-2 bg-[#FFFDF9]/90 border border-[#EAE3D2] shadow-sm px-3.5 py-1.5 rounded-xl">
                  {/* 5 Green Trustpilot Stars */}
                  <div className="flex items-center space-x-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <div key={star} className="w-4 h-4 bg-[#00b67a] flex items-center justify-center rounded-[2px]">
                        <Star className="w-2.5 h-2.5 text-white fill-white" />
                      </div>
                    ))}
                  </div>
                  <span className="font-bold text-stone-900 text-xs">{loginConfig.main.trustpilotScore || '4.8'}</span>
                  <div className="flex items-center text-[#00b67a] text-[11px] font-bold">
                    <span>{loginConfig.main.trustpilotLabel || '★ Trustpilot'}</span>
                  </div>
                </div>

                <p className="text-xs text-stone-600 font-medium tracking-tight">
                  {loginConfig.main.trustpilotTagline}
                </p>
              </div>
            )}
          </div>
        </div>
        )}
      </main>
      
      {!isAnyPublicModalOpen && (
        <>
          {/* 1. STATISTICS SECTION */}
          {loginConfig.main.showStatsSection && (
            <div className="content-auto">
              <LoginStatsSection
                stats={{
                  ordersDelivered: publicSettings?.statsOrdersDelivered || '25,000',
                  registeredUsers: publicSettings?.statsRegisteredUsers || '10,000',
                  activeServices: publicSettings?.statsActiveServices || '2,487',
                  ordersToday: publicSettings?.statsOrdersToday || '1,188',
                }}
                labels={{
                  ordersDelivered: loginConfig.main.stat1Label,
                  registeredUsers: loginConfig.main.stat2Label,
                  activeServices: loginConfig.main.stat3Label,
                  ordersToday: loginConfig.main.stat4Label,
                }}
              />
            </div>
          )}

          {/* 2. AUTO-MOVING SOCIAL PLATFORMS MARQUEE */}
          {loginConfig.main.showPlatformMarquee && (
            <div className="content-auto min-h-[104px] sm:min-h-[152px]">
              <Suspense fallback={<div className="w-full py-3 sm:py-6 min-h-[104px] sm:min-h-[152px]" aria-hidden="true" />}>
                <LoginPlatformMarquee />
              </Suspense>
            </div>
          )}

          {/* 3. FAQ SECTION */}
          {loginConfig.main.showFaqSection && (
            <div className="content-auto min-h-[360px]">
              <Suspense fallback={<div className="w-full py-10 sm:py-20 min-h-[360px]" aria-hidden="true" />}>
                <LoginFaqSection
                  isDedicatedFaqRoute={isFaqRoute}
                  heading={loginConfig.main.faqHeading}
                  subheading={loginConfig.main.faqSubheading}
                  items={loginConfig.main.faqItems}
                />
              </Suspense>
            </div>
          )}
        </>
      )}

      {/* 4. FOOTER */}
      {loginConfig.footer.showFooter && (
        <Suspense fallback={<div className="w-full min-h-[280px] border-t border-[#EAE3D2] bg-[#FFFDF9]/95" aria-hidden="true" />}>
          <LoginFooter
            websiteName={websiteName}
            websiteLogo={websiteLogo}
            telegramUrl={loginConfig.header.telegramUrl}
            footerConfig={loginConfig.footer}
            onOpenCategory={(cat) => { handleOpenServicesCategory(cat); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            onOpenAboutUs={() => { closeAllPublicModals(); setShowAboutModal(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            onOpenBlog={() => { closeAllPublicModals(); setShowBlogModal(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            onOpenApi={() => { closeAllPublicModals(); setShowApiModal(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            onOpenChildPanels={() => { closeAllPublicModals(); setShowChildPanelsModal(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            onOpenAffiliates={() => { closeAllPublicModals(); setShowAffiliatesModal(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            onOpenTerms={() => { closeAllPublicModals(); setShowTermsModal(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            onOpenPrivacy={() => { closeAllPublicModals(); setShowPrivacyModal(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            onOpenSupport={() => { closeAllPublicModals(); setShowContactModal(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            onOpenContact={() => { closeAllPublicModals(); setShowContactModal(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            onScrollToFaq={handleScrollToFaq}
            onOpenLogin={() => {
              closeAllPublicModals();
              setAuthMode('signin');
              setIsLoginRoute(true);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </Suspense>
      )}

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setShowForgotModal(false)}
            className="absolute inset-0 bg-black/60 sm:bg-black/50 sm:backdrop-blur-sm animate-ui-fade-in"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="forgot-password-modal-title"
            className="w-full max-w-md bg-[#FFFDF9] border border-[#EAE3D2] rounded-3xl overflow-hidden shadow-2xl relative z-10 p-6 text-left animate-ui-modal-in"
          >
              <div className="flex items-center justify-between pb-3 border-b border-[#EAE3D2]">
                <h3 id="forgot-password-modal-title" className="text-base font-bold text-stone-900">Reset your password</h3>
                <button
                  type="button"
                  aria-label="Close password reset modal"
                  onClick={() => setShowForgotModal(false)}
                  className="p-1.5 rounded-lg hover:bg-[#F5F0E4] text-stone-400 hover:text-stone-700 transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {forgotMessage ? (
                <div className="py-6 text-center space-y-4">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                    <CheckCircle className="w-6 h-6" />
                  </div>
                  <p className="text-xs text-stone-600 leading-relaxed font-medium">{forgotMessage}</p>
                  <button
                    onClick={() => {
                      setShowForgotModal(false);
                      setForgotMessage(null);
                    }}
                    className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer min-h-[44px]"
                  >
                    Back to Login
                  </button>
                </div>
              ) : (
                <form onSubmit={handleForgotSubmit} className="py-4 space-y-4">
                  <p className="text-xs text-stone-500 leading-relaxed">
                    Enter the email address registered with your account. We'll send you verification instructions.
                  </p>
                  <div className="space-y-1.5">
                    <label htmlFor="forgot-email" className="text-[11px] font-bold text-stone-700 uppercase tracking-wider block">
                      Registered Email
                    </label>
                    <input
                      id="forgot-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#EAE3D2] text-stone-900 placeholder-stone-400 focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none text-xs transition-all min-h-[44px]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-md shadow-red-500/20 transition-all cursor-pointer min-h-[44px]"
                  >
                    Send Reset Link
                  </button>
                </form>
              )}
            </div>
          </div>
      )}

    </div>
  );
};
