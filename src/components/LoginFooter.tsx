import React from 'react';
import { Send, Shield, Sparkles } from 'lucide-react';
import { AnimatedLogo } from './AnimatedLogo.tsx';

interface LoginFooterConfigProps {
  brandDescription?: string;
  telegramLabel?: string;
  supportBtnLabel?: string;
  col1Heading?: string;
  col2Heading?: string;
  col3Heading?: string;
  copyrightText?: string;
  showBottomLinks?: boolean;
}

interface LoginFooterProps {
  websiteName?: string;
  websiteLogo?: string;
  telegramUrl?: string;
  footerConfig?: LoginFooterConfigProps;
  onOpenCategory: (category: string) => void;
  onOpenAboutUs?: () => void;
  onOpenBlog: () => void;
  onOpenApi: () => void;
  onOpenChildPanels: () => void;
  onOpenAffiliates: () => void;
  onOpenTerms: () => void;
  onOpenPrivacy: () => void;
  onOpenSupport: () => void;
  onOpenContact: () => void;
  onScrollToFaq: () => void;
  onOpenLogin?: () => void;
}

export const LoginFooter: React.FC<LoginFooterProps> = ({
  websiteName = 'YouthSMM',
  websiteLogo,
  telegramUrl = 'https://t.me/securesmmtursted',
  footerConfig,
  onOpenCategory,
  onOpenAboutUs,
  onOpenBlog,
  onOpenApi,
  onOpenChildPanels,
  onOpenAffiliates,
  onOpenTerms,
  onOpenPrivacy,
  onOpenSupport,
  onOpenContact,
  onScrollToFaq,
  onOpenLogin,
}) => {
  const brandDescription =
    footerConfig?.brandDescription ||
    'YouthSMM provides affordable social media marketing services for Instagram, YouTube, Facebook, Telegram and other popular platforms.';
  const telegramLabel = footerConfig?.telegramLabel || 'Telegram';
  const supportBtnLabel = footerConfig?.supportBtnLabel || '24/7 Support';
  const col1Heading = footerConfig?.col1Heading || 'Services';
  const col2Heading = footerConfig?.col2Heading || 'Company';
  const col3Heading = footerConfig?.col3Heading || 'Support';
  const copyrightText = footerConfig?.copyrightText || '© 2026 YouthSMM. All rights reserved.';
  const showBottomLinks = footerConfig?.showBottomLinks !== false;

  return (
    <footer className="content-auto w-full bg-[#FFFDF9]/95 text-stone-600 py-12 sm:py-16 px-4 sm:px-6 md:px-8 border-t border-[#EAE3D2] relative z-10 box-border">
      <div className="w-full max-w-6xl mx-auto box-border">
        {/* Main 4-Column Grid on Desktop, stacked on Mobile */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-8 sm:gap-10 pb-12 border-b border-[#EAE3D2]">
          
          {/* ========================================================================= */}
          {/* LEFT SECTION: Brand Logo & Description */}
          {/* ========================================================================= */}
          <div className="sm:col-span-2 md:col-span-4 space-y-4">
            <div className="flex items-center space-x-2.5">
              {websiteLogo ? (
                <img
                  src={websiteLogo}
                  alt={websiteName || 'YouthSMM'}
                  width={140}
                  height={32}
                  loading="lazy"
                  fetchPriority="low"
                  className="h-8 max-w-[150px] object-contain"
                  decoding="async"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <AnimatedLogo size="md" showText={true} priority={false} />
              )}
            </div>

            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed max-w-sm">
              {brandDescription}
            </p>

            <div className="pt-1 flex items-center space-x-3">
              <a
                href={telegramUrl || 'https://t.me/securesmmtursted'}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-3.5 rounded-xl bg-[#FFFDF9] hover:bg-sky-50 hover:text-sky-600 border border-[#EAE3D2] shadow-xs flex items-center space-x-1.5 text-stone-700 transition-all text-xs font-semibold"
                title="Telegram Support"
              >
                <Send className="w-3.5 h-3.5 text-sky-500" />
                <span>{telegramLabel}</span>
              </a>

              <a
                href="/contact"
                onClick={(e) => { e.preventDefault(); onOpenContact(); }}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#FFFDF9] hover:bg-red-50 hover:text-red-600 border border-[#EAE3D2] shadow-xs flex items-center text-stone-700 transition-all text-xs font-semibold cursor-pointer"
              >
                {supportBtnLabel}
              </a>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* SERVICES COLUMN */}
          {/* ========================================================================= */}
          <div className="sm:col-span-1 md:col-span-3 space-y-3.5">
            <h3 className="text-xs font-bold text-red-600 uppercase tracking-wider font-mono">
              {col1Heading}
            </h3>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              <li>
                <a
                  href="/services?category=Instagram"
                  onClick={(e) => { e.preventDefault(); onOpenCategory('Instagram'); }}
                  className="text-stone-600 hover:text-red-600 transition-colors cursor-pointer text-left py-0.5 inline-block"
                >
                  Instagram Services
                </a>
              </li>
              <li>
                <a
                  href="/services?category=YouTube"
                  onClick={(e) => { e.preventDefault(); onOpenCategory('YouTube'); }}
                  className="text-stone-600 hover:text-red-600 transition-colors cursor-pointer text-left py-0.5 inline-block"
                >
                  YouTube Services
                </a>
              </li>
              <li>
                <a
                  href="/services?category=Facebook"
                  onClick={(e) => { e.preventDefault(); onOpenCategory('Facebook'); }}
                  className="text-stone-600 hover:text-red-600 transition-colors cursor-pointer text-left py-0.5 inline-block"
                >
                  Facebook Services
                </a>
              </li>
              <li>
                <a
                  href="/services?category=Telegram"
                  onClick={(e) => { e.preventDefault(); onOpenCategory('Telegram'); }}
                  className="text-stone-600 hover:text-red-600 transition-colors cursor-pointer text-left py-0.5 inline-block"
                >
                  Telegram Services
                </a>
              </li>
              <li>
                <a
                  href="/services"
                  onClick={(e) => { e.preventDefault(); onOpenCategory('All'); }}
                  className="text-red-600 hover:text-red-700 font-bold transition-colors cursor-pointer text-left py-0.5 inline-flex items-center space-x-1"
                >
                  <span>All SMM Services</span>
                  <span>&rarr;</span>
                </a>
              </li>
            </ul>
          </div>

          {/* ========================================================================= */}
          {/* COMPANY COLUMN */}
          {/* ========================================================================= */}
          <div className="sm:col-span-1 md:col-span-2 space-y-3.5">
            <h3 className="text-xs font-bold text-red-600 uppercase tracking-wider font-mono">
              {col2Heading}
            </h3>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              <li>
                <a
                  href="/about"
                  onClick={(e) => { e.preventDefault(); onOpenAboutUs(); }}
                  className="text-stone-600 hover:text-red-600 transition-colors cursor-pointer text-left py-0.5 font-bold flex items-center space-x-1"
                >
                  <span>About Us</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-red-100 text-red-700 font-semibold">Info</span>
                </a>
              </li>
              <li>
                <a
                  href="/blog"
                  onClick={(e) => { e.preventDefault(); onOpenBlog(); }}
                  className="text-stone-600 hover:text-red-600 transition-colors cursor-pointer text-left py-0.5 inline-block"
                >
                  Blog & News
                </a>
              </li>
              <li>
                <a
                  href="/api-docs"
                  onClick={(e) => { e.preventDefault(); onOpenApi(); }}
                  className="text-stone-600 hover:text-red-600 transition-colors cursor-pointer text-left py-0.5 inline-block"
                >
                  API Documentation
                </a>
              </li>
              <li>
                <a
                  href="/child-panels"
                  onClick={(e) => { e.preventDefault(); onOpenChildPanels(); }}
                  className="text-stone-600 hover:text-red-600 transition-colors cursor-pointer text-left py-0.5 inline-block"
                >
                  Child Panels
                </a>
              </li>
              <li>
                <a
                  href="/affiliates"
                  onClick={(e) => { e.preventDefault(); onOpenAffiliates(); }}
                  className="text-stone-600 hover:text-red-600 transition-colors cursor-pointer text-left py-0.5 inline-block"
                >
                  Affiliates Program
                </a>
              </li>
            </ul>
          </div>

          {/* ========================================================================= */}
          {/* SUPPORT COLUMN */}
          {/* ========================================================================= */}
          <div className="sm:col-span-2 md:col-span-3 space-y-3.5">
            <h3 className="text-xs font-bold text-red-600 uppercase tracking-wider font-mono">
              {col3Heading}
            </h3>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              <li>
                <a
                  href="/faq"
                  onClick={(e) => { e.preventDefault(); onScrollToFaq(); }}
                  className="text-stone-600 hover:text-red-600 transition-colors cursor-pointer text-left py-0.5 inline-block"
                >
                  FAQ & Knowledge Base
                </a>
              </li>
              <li>
                <a
                  href="/contact"
                  onClick={(e) => { e.preventDefault(); onOpenSupport(); }}
                  className="text-stone-600 hover:text-red-600 transition-colors cursor-pointer text-left py-0.5 inline-block"
                >
                  Tickets & Support
                </a>
              </li>
              <li>
                <a
                  href="/terms"
                  onClick={(e) => { e.preventDefault(); onOpenTerms(); }}
                  className="text-stone-600 hover:text-red-600 transition-colors cursor-pointer text-left py-0.5 inline-block"
                >
                  Terms of Service
                </a>
              </li>
              <li>
                <a
                  href="/privacy"
                  onClick={(e) => { e.preventDefault(); onOpenPrivacy(); }}
                  className="text-stone-600 hover:text-red-600 transition-colors cursor-pointer text-left py-0.5 inline-block"
                >
                  Privacy Policy
                </a>
              </li>
              <li>
                <a
                  href="/contact"
                  onClick={(e) => { e.preventDefault(); onOpenContact(); }}
                  className="text-stone-600 hover:text-red-600 transition-colors cursor-pointer text-left py-0.5 inline-block"
                >
                  Contact Us
                </a>
              </li>
              <li>
                <a
                  href="/login"
                  onClick={(e) => {
                    if (onOpenLogin) {
                      e.preventDefault();
                      onOpenLogin();
                    }
                  }}
                  className="text-stone-600 hover:text-red-600 transition-colors cursor-pointer text-left py-0.5 inline-block font-medium"
                >
                  Login / Sign In
                </a>
              </li>
            </ul>
          </div>

        </div>

        {/* ========================================================================= */}
        {/* BOTTOM COPYRIGHT BAR */}
        {/* ========================================================================= */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-stone-500 gap-4">
          <p>{copyrightText}</p>
          {showBottomLinks && (
          <div className="flex items-center flex-wrap justify-center gap-x-3 gap-y-2">
            <a
              href="/services"
              onClick={(e) => { e.preventDefault(); onOpenCategory('All'); }}
              className="hover:text-red-600 transition-colors cursor-pointer font-medium"
            >
              Services
            </a>
            <span>&middot;</span>
            <a
              href="/blog"
              onClick={(e) => { e.preventDefault(); onOpenBlog(); }}
              className="hover:text-red-600 transition-colors cursor-pointer font-medium"
            >
              Blog
            </a>
            <span>&middot;</span>
            <a
              href="/about"
              onClick={(e) => { e.preventDefault(); onOpenAboutUs?.(); }}
              className="hover:text-red-600 transition-colors cursor-pointer font-medium"
            >
              About Us
            </a>
            <span>&middot;</span>
            <a
              href="/contact"
              onClick={(e) => { e.preventDefault(); onOpenContact(); }}
              className="hover:text-red-600 transition-colors cursor-pointer font-medium"
            >
              Contact Us
            </a>
            <span>&middot;</span>
            <a
              href="/login"
              onClick={(e) => {
                if (onOpenLogin) {
                  e.preventDefault();
                  onOpenLogin();
                }
              }}
              className="hover:text-red-600 transition-colors cursor-pointer font-medium"
            >
              Login
            </a>
            <span>&middot;</span>
            <a
              href="/terms"
              onClick={(e) => { e.preventDefault(); onOpenTerms(); }}
              className="hover:text-red-600 transition-colors cursor-pointer"
            >
              Terms of Service
            </a>
            <span>&middot;</span>
            <a
              href="/privacy"
              onClick={(e) => { e.preventDefault(); onOpenPrivacy(); }}
              className="hover:text-red-600 transition-colors cursor-pointer"
            >
              Privacy Policy
            </a>
            <span>&middot;</span>
            <a
              href="/api-docs"
              onClick={(e) => { e.preventDefault(); onOpenApi(); }}
              className="hover:text-red-600 transition-colors cursor-pointer"
            >
              API Docs
            </a>
          </div>
          )}
        </div>
      </div>
    </footer>
  );
};
