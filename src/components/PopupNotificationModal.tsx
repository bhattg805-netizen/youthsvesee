import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface PopupNotificationModalProps {
  publicSettings: any;
  page: 'landing' | 'dashboard';
  forcePreview?: boolean;
  onClosePreview?: () => void;
}

const STORAGE_PREFIX = 'youthsmm_popup_notif_dismissed_';

function isSafeUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const PopupNotificationModal: React.FC<PopupNotificationModalProps> = ({
  publicSettings,
  page,
  forcePreview = false,
  onClosePreview,
}) => {
  const [open, setOpen] = useState(false);

  const enabled = publicSettings?.popupNotificationEnabled !== 'disabled';
  const title = (
    publicSettings?.popupNotificationTitle || 'Join our Telegram channel for updates & offers'
  ).trim();
  const message = (publicSettings?.popupNotificationMessage || '').trim();
  const buttonText = (publicSettings?.popupNotificationButtonText || 'Join channel').trim();
  const rawButtonUrl = (
    publicSettings?.popupNotificationButtonUrl ||
    publicSettings?.telegramChannel ||
    'https://t.me/securesmmtursted'
  ).trim();
  const buttonUrl = isSafeUrl(rawButtonUrl) ? rawButtonUrl : '';
  const targetPages = publicSettings?.popupNotificationPages || 'both';
  const frequency = publicSettings?.popupNotificationFrequency || 'once_per_session';
  const revision = String(publicSettings?.popupNotificationRevision || '1');
  const rawDelay = Number(publicSettings?.popupNotificationDelaySec ?? 2);
  const delayMs = Math.max(0, Math.min(30, Number.isFinite(rawDelay) ? rawDelay : 2)) * 1000;

  const storageKey = `${STORAGE_PREFIX}${revision}`;

  const shouldDisplayForPage = targetPages === 'both' || targetPages === page;

  useEffect(() => {
    if (forcePreview) {
      setOpen(true);
      return;
    }

    if (!enabled || !title || !shouldDisplayForPage) {
      setOpen(false);
      return;
    }

    try {
      if (frequency === 'once_per_session') {
        if (sessionStorage.getItem(storageKey) === '1') {
          setOpen(false);
          return;
        }
      } else if (frequency === 'once_per_day') {
        const lastRaw = localStorage.getItem(storageKey);
        const lastTs = lastRaw ? Number(lastRaw) : 0;
        if (lastTs && Date.now() - lastTs < 24 * 60 * 60 * 1000) {
          setOpen(false);
          return;
        }
      }
    } catch {
      // ignore storage errors
    }

    const timer = window.setTimeout(() => {
      setOpen(true);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [forcePreview, enabled, title, shouldDisplayForPage, frequency, storageKey, delayMs]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const markDismissed = () => {
    if (forcePreview) return;
    try {
      if (frequency === 'once_per_session') {
        sessionStorage.setItem(storageKey, '1');
      } else if (frequency === 'once_per_day') {
        localStorage.setItem(storageKey, String(Date.now()));
      }
    } catch {
      // ignore storage errors
    }
  };

  const handleDismiss = () => {
    markDismissed();
    setOpen(false);
    if (forcePreview && onClosePreview) {
      onClosePreview();
    }
  };

  if (!open || (!forcePreview && (!enabled || !title))) return null;

  const isExternal = buttonUrl.startsWith('http://') || buttonUrl.startsWith('https://');

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/75 sm:bg-black/60 sm:backdrop-blur-[3px] animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleDismiss();
      }}
    >
      <div className="relative w-full max-w-[430px] rounded-[24px] bg-[#2C1A15] border border-[#7C4A3A]/60 shadow-2xl shadow-black/70 p-6 sm:p-7 animate-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Close notification"
          title="Close"
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white/90 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4 stroke-[2.5]" />
        </button>

        <h2 className="text-[20px] sm:text-[22px] font-black text-white leading-[1.28] tracking-tight pr-9">
          {title}
        </h2>

        {message && (
          <p className="mt-2.5 text-sm text-[#E5CFC7] leading-relaxed whitespace-pre-line">
            {message}
          </p>
        )}

        {buttonText && buttonUrl && (
          <div className="mt-5">
            <a
              href={buttonUrl}
              target={isExternal ? '_blank' : undefined}
              rel={isExternal ? 'noopener noreferrer' : undefined}
              onClick={handleDismiss}
              className="inline-flex items-center justify-center px-6 py-3 rounded-2xl bg-[#F05A3E] hover:bg-[#E04B30] text-white font-bold text-sm shadow-lg shadow-[#F05A3E]/25 transition-all active:scale-95"
            >
              {buttonText}
            </a>
          </div>
        )}
      </div>
    </div>
  );
};
