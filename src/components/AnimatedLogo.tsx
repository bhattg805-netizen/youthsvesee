import React from 'react';
import { fetchPublicSettings } from '../lib/api.ts';

interface AnimatedLogoProps {
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  theme?: 'dark' | 'light' | 'auto';
  badgeText?: string;
}

const DEFAULT_BRAND_BANNER_LOGO = '/assets/brand-logo-christmas.png';

export const AnimatedLogo: React.FC<AnimatedLogoProps> = ({
  className = '',
  size = 'md',
  theme = 'auto',
}) => {
  const [logoImg, setLogoImg] = React.useState<string>('');
  const [siteName, setSiteName] = React.useState<string>('YouthSMM');

  React.useEffect(() => {
    const syncFromSettings = (data?: Record<string, any> | null) => {
      if (data) {
        if (data.websiteLogo !== undefined) {
          setLogoImg(data.websiteLogo || '');
        }
        if (data.websiteName && data.websiteName.toLowerCase() !== 'ethicalsmm') {
          setSiteName(data.websiteName);
        } else {
          setSiteName('YouthSMM');
        }
      }
    };

    const cachedLogo = localStorage.getItem('websiteLogo');
    const cachedName = localStorage.getItem('websiteName');
    if (cachedLogo) setLogoImg(cachedLogo);
    if (cachedName && cachedName.toLowerCase() !== 'ethicalsmm') {
      setSiteName(cachedName);
    } else {
      setSiteName('YouthSMM');
    }

    fetchPublicSettings().then(syncFromSettings);

    const handleSettingsUpdate = () => {
      try {
        const raw = localStorage.getItem('youthsmm_public_settings');
        if (raw) syncFromSettings(JSON.parse(raw));
      } catch (_) {}
      fetchPublicSettings({ force: true }).then(syncFromSettings);
    };

    window.addEventListener('youthsmm_settings_updated', handleSettingsUpdate);
    window.addEventListener('storage', handleSettingsUpdate);
    return () => {
      window.removeEventListener('youthsmm_settings_updated', handleSettingsUpdate);
      window.removeEventListener('storage', handleSettingsUpdate);
    };
  }, []);

  const bannerHeightClasses = {
    xs: 'h-8',
    sm: 'h-9 sm:h-10',
    md: 'h-10 sm:h-11',
    lg: 'h-12 sm:h-14',
    xl: 'h-14 sm:h-16',
  };

  const bannerDims = {
    xs: { w: 95, h: 32 },
    sm: { w: 119, h: 40 },
    md: { w: 131, h: 44 },
    lg: { w: 167, h: 56 },
    xl: { w: 190, h: 64 },
  };

  const resolvedSrc = logoImg || DEFAULT_BRAND_BANNER_LOGO;
  const isDefaultBanner = !logoImg;
  const dims = bannerDims[size];
  const borderTone =
    theme === 'light'
      ? 'border-stone-800/20 shadow-sm'
      : 'border-orange-500/25 shadow-md shadow-black/30';

  return (
    <div className={`inline-flex items-center select-none group ${className}`}>
      <div
        className={`${bannerHeightClasses[size]} ${
          isDefaultBanner
            ? 'animated-logo-banner'
            : `rounded-xl overflow-hidden border bg-[#080808] ${borderTone}`
        } flex items-center justify-center transition-all duration-200 group-hover:scale-[1.02] active:scale-[0.98]`}
      >
        <img
          src={resolvedSrc}
          alt={`${siteName || 'YouthSMM'} — SMM Panel`}
          width={dims.w}
          height={dims.h}
          fetchPriority="high"
          decoding="sync"
          referrerPolicy="no-referrer"
          className={`h-full w-auto max-w-full object-contain block ${
            isDefaultBanner ? 'animated-logo-banner-img' : ''
          }`}
        />
      </div>
    </div>
  );
};


