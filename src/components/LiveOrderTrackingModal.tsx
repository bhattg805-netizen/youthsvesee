import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  Copy,
  Check,
  Activity,
  Zap,
  Pause,
  Play,
} from 'lucide-react';

export interface LiveTrackTimelineStep {
  key: string;
  title: string;
  detail: string;
  status: 'done' | 'active' | 'pending' | 'error';
}

export interface LiveTrackPayload {
  id: number;
  serviceName: string;
  link: string;
  quantity: number;
  delivered: number;
  remains: number;
  startCount: number;
  currentCount: number;
  charge: number;
  status: string;
  normStatus: 'completed' | 'cancelled' | 'partial' | 'processing' | 'pending';
  refillStatus: string;
  progressPercent: number;
  createdAt: string;
  elapsedSeconds: number;
  avgSpeedPerMin: number;
  etaText: string;
  isLiveActive: boolean;
  syncedAt: string;
  timeline: LiveTrackTimelineStep[];
}

interface LiveOrderTrackingModalProps {
  orderId: number | null;
  token: string;
  isDarkMode: boolean;
  formatAmount: (inr: number) => string;
  onClose: () => void;
  onOrderUpdated?: (updated: LiveTrackPayload) => void;
  showSuccess: (msg: string) => void;
}

const getProgressWidthClass = (pct: number) => {
  const step = Math.min(100, Math.max(0, Math.round(pct / 5) * 5));
  const map: Record<number, string> = {
    0: 'w-0', 5: 'w-[5%]', 10: 'w-[10%]', 15: 'w-[15%]', 20: 'w-[20%]',
    25: 'w-1/4', 30: 'w-[30%]', 35: 'w-[35%]', 40: 'w-[40%]', 45: 'w-[45%]',
    50: 'w-1/2', 55: 'w-[55%]', 60: 'w-[60%]', 65: 'w-[65%]', 70: 'w-[70%]',
    75: 'w-3/4', 80: 'w-[80%]', 85: 'w-[85%]', 90: 'w-[90%]', 95: 'w-[95%]',
    100: 'w-full',
  };
  return map[step] || 'w-0';
};

const safeHref = (rawUrl?: string) => {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '#';
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return '#';
  }
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

export const LiveOrderTrackingModal: React.FC<LiveOrderTrackingModalProps> = ({
  orderId,
  token,
  isDarkMode,
  formatAmount,
  onClose,
  onOrderUpdated,
  showSuccess,
}) => {
  const [data, setData] = useState<LiveTrackPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoLive, setAutoLive] = useState(true);
  const [secondsAgo, setSecondsAgo] = useState(0);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const lastSyncRef = useRef<number>(Date.now());
  const onOrderUpdatedRef = useRef(onOrderUpdated);
  useEffect(() => {
    onOrderUpdatedRef.current = onOrderUpdated;
  }, [onOrderUpdated]);

  const fetchTracking = useCallback(async (isManual = false) => {
    if (!orderId || !token) return;
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch(`/api/user/orders/${encodeURIComponent(String(orderId))}/track`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || `Unable to track Order #${orderId}.`);
        return;
      }
      setError(null);
      setData(json as LiveTrackPayload);
      lastSyncRef.current = Date.now();
      setSecondsAgo(0);
      if (onOrderUpdatedRef.current) {
        onOrderUpdatedRef.current(json as LiveTrackPayload);
      }
    } catch (err: any) {
      setError(err?.message || 'Network error while fetching live tracking.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [orderId, token]);

  useEffect(() => {
    if (!orderId) return;
    setLoading(true);
    setData(null);
    setError(null);
    fetchTracking(false);
  }, [orderId, fetchTracking]);

  // Auto-refresh every 6s while order is active & live mode is enabled
  useEffect(() => {
    if (!orderId || !autoLive || (data && !data.isLiveActive)) return;
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchTracking(false);
    }, 6000);
    return () => clearInterval(interval);
  }, [orderId, autoLive, data, fetchTracking]);

  // "Updated Xs ago" ticker
  useEffect(() => {
    const t = setInterval(() => {
      setSecondsAgo(Math.max(0, Math.floor((Date.now() - lastSyncRef.current) / 1000)));
    }, 1000);
    return () => clearInterval(t);
  }, []);

  // ESC to close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!orderId) return null;

  const statusBadge = (() => {
    if (!data) return { label: 'Loading', cls: 'bg-gray-500/20 text-gray-300 border-gray-500/30' };
    if (data.normStatus === 'completed') return { label: 'Completed', cls: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' };
    if (data.normStatus === 'processing') return { label: 'In Progress', cls: 'bg-blue-500/20 text-blue-400 border-blue-500/30' };
    if (data.normStatus === 'partial') return { label: 'Partial', cls: 'bg-purple-500/20 text-purple-400 border-purple-500/30' };
    if (data.normStatus === 'cancelled') return { label: 'Cancelled', cls: 'bg-rose-500/20 text-rose-400 border-rose-500/30' };
    return { label: 'Pending', cls: 'bg-amber-500/20 text-amber-400 border-amber-500/30' };
  })();

  const handleCopySummary = () => {
    if (!data) return;
    const summary = `Order #${data.id}\nService: ${data.serviceName}\nStatus: ${statusBadge.label} (${data.progressPercent}%)\nDelivered: ${data.delivered} / ${data.quantity} (Remains: ${data.remains})\nStart Count: ${data.startCount} → Current: ${data.currentCount}\nETA: ${data.etaText}\nLink: ${data.link}`;
    navigator.clipboard?.writeText(summary).catch(() => {});
    setCopiedSummary(true);
    showSuccess('Live tracking summary copied!');
    setTimeout(() => setCopiedSummary(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-[110] bg-black/80 sm:bg-black/75 sm:backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${
          isDarkMode
            ? 'bg-[#181818] border-[#2E2E2E] text-white'
            : 'bg-white border-stone-200 text-stone-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
          isDarkMode ? 'border-[#282828] bg-[#141414]' : 'border-stone-200 bg-stone-50'
        }`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#FF3030]/15 text-[#FF3030] border border-[#FF3030]/30 flex items-center justify-center shrink-0">
              <Activity className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-black tracking-tight">
                  Live Tracking <span className="font-mono text-[#FF3030]">#{data?.id || orderId}</span>
                </h3>
                {data?.isLiveActive && autoLive && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    LIVE
                  </span>
                )}
              </div>
              <p className="text-[11px] text-gray-400">
                {data
                  ? data.isLiveActive
                    ? autoLive
                      ? `Auto-updating · synced ${secondsAgo}s ago`
                      : `Auto-update paused · synced ${secondsAgo}s ago`
                    : `Final status synced ${secondsAgo}s ago`
                  : 'Connecting to live order tracker...'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close live tracker"
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              isDarkMode ? 'bg-[#222] hover:bg-[#2C2C2C] text-gray-300' : 'bg-stone-200 hover:bg-stone-300 text-stone-700'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {loading ? (
            <div className="py-12 text-center space-y-3">
              <RefreshCw className="w-7 h-7 mx-auto text-[#FF3030] animate-spin" />
              <div className="text-xs font-bold text-gray-400">Fetching live order progress...</div>
            </div>
          ) : error ? (
            <div className="p-5 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-center space-y-2">
              <AlertCircle className="w-7 h-7 mx-auto text-rose-400" />
              <div className="text-sm font-bold text-rose-300">{error}</div>
              <button
                type="button"
                onClick={() => fetchTracking(true)}
                className="mt-2 px-4 py-1.5 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs font-bold cursor-pointer"
              >
                Try Again
              </button>
            </div>
          ) : data ? (
            <>
              {/* Service & Link */}
              <div className={`p-4 rounded-2xl border space-y-2 ${
                isDarkMode ? 'bg-[#121212] border-[#262626]' : 'bg-stone-50 border-stone-200'
              }`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs sm:text-sm font-extrabold leading-snug min-w-0">
                    {data.serviceName}
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border shrink-0 ${statusBadge.cls}`}>
                    {statusBadge.label}
                  </span>
                </div>
                <a
                  href={safeHref(data.link)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-mono text-blue-400 hover:underline flex items-center gap-1 break-all"
                >
                  <span className="truncate">{data.link}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-gray-400 font-mono">
                  <span>Charge: <strong className={isDarkMode ? 'text-white' : 'text-stone-900'}>{formatAmount(data.charge)}</strong></span>
                  <span className="flex items-center gap-1 text-amber-400 font-bold">
                    <Zap className="w-3 h-3" />
                    {data.avgSpeedPerMin > 0 ? `~${data.avgSpeedPerMin.toLocaleString()}/min · ` : ''}{data.etaText}
                  </span>
                </div>
              </div>

              {/* Big Progress Bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span className={isDarkMode ? 'text-gray-300' : 'text-stone-700'}>Delivery Progress</span>
                  <span className={`font-mono text-sm ${
                    data.normStatus === 'completed' ? 'text-emerald-400' : data.normStatus === 'cancelled' ? 'text-rose-400' : 'text-amber-400'
                  }`}>
                    {data.progressPercent}%
                  </span>
                </div>
                <div className={`w-full h-3.5 rounded-full overflow-hidden ${isDarkMode ? 'bg-black/40 border border-white/5' : 'bg-stone-200'}`}>
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${getProgressWidthClass(data.progressPercent)} ${
                      data.normStatus === 'completed'
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                        : data.normStatus === 'cancelled'
                        ? 'bg-rose-500'
                        : 'bg-gradient-to-r from-[#FF3030] via-amber-400 to-emerald-400'
                    }`}
                  />
                </div>
              </div>

              {/* 4 KPI Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div className={`p-3 rounded-2xl border ${isDarkMode ? 'bg-[#121212] border-[#262626]' : 'bg-stone-50 border-stone-200'}`}>
                  <div className="text-[10px] font-bold uppercase text-gray-400">Quantity</div>
                  <div className="text-sm sm:text-base font-black font-mono mt-0.5">{data.quantity.toLocaleString()}</div>
                </div>
                <div className={`p-3 rounded-2xl border ${isDarkMode ? 'bg-[#121212] border-[#262626]' : 'bg-stone-50 border-stone-200'}`}>
                  <div className="text-[10px] font-bold uppercase text-emerald-400">Delivered</div>
                  <div className="text-sm sm:text-base font-black font-mono text-emerald-400 mt-0.5">{data.delivered.toLocaleString()}</div>
                </div>
                <div className={`p-3 rounded-2xl border ${isDarkMode ? 'bg-[#121212] border-[#262626]' : 'bg-stone-50 border-stone-200'}`}>
                  <div className="text-[10px] font-bold uppercase text-amber-400">Remains</div>
                  <div className="text-sm sm:text-base font-black font-mono text-amber-400 mt-0.5">{data.remains.toLocaleString()}</div>
                </div>
                <div className={`p-3 rounded-2xl border ${isDarkMode ? 'bg-[#121212] border-[#262626]' : 'bg-stone-50 border-stone-200'}`}>
                  <div className="text-[10px] font-bold uppercase text-sky-400">Start → Now</div>
                  <div className="text-xs sm:text-sm font-black font-mono text-sky-400 mt-1 truncate">
                    {data.startCount.toLocaleString()} → {data.currentCount.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* 4-Step Delivery Timeline */}
              <div className="space-y-1">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400 mb-2">
                  Live Status Timeline
                </div>
                <div className="space-y-2.5">
                  {data.timeline.map((step, idx) => {
                    const isLast = idx === data.timeline.length - 1;
                    return (
                      <div key={step.key} className="flex items-start gap-3">
                        <div className="flex flex-col items-center shrink-0">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center border ${
                            step.status === 'done'
                              ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                              : step.status === 'active'
                              ? 'bg-amber-500/20 border-amber-500/50 text-amber-400'
                              : step.status === 'error'
                              ? 'bg-rose-500/20 border-rose-500/40 text-rose-400'
                              : isDarkMode
                              ? 'bg-[#141414] border-[#2A2A2A] text-gray-500'
                              : 'bg-stone-100 border-stone-300 text-stone-400'
                          }`}>
                            {step.status === 'done' ? (
                              <CheckCircle2 className="w-4 h-4" />
                            ) : step.status === 'active' ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : step.status === 'error' ? (
                              <AlertCircle className="w-4 h-4" />
                            ) : (
                              <Clock className="w-3.5 h-3.5" />
                            )}
                          </div>
                          {!isLast && (
                            <div className={`w-0.5 h-5 mt-1 ${
                              step.status === 'done' ? 'bg-emerald-500/40' : isDarkMode ? 'bg-[#2A2A2A]' : 'bg-stone-200'
                            }`} />
                          )}
                        </div>
                        <div className="min-w-0 pt-0.5">
                          <div className={`text-xs font-extrabold ${
                            step.status === 'pending' ? 'text-gray-400' : isDarkMode ? 'text-white' : 'text-stone-900'
                          }`}>
                            {step.title}
                          </div>
                          <div className="text-[11px] text-gray-400 mt-0.5">{step.detail}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : null}
        </div>

        {/* Footer Controls */}
        <div className={`px-5 py-3.5 border-t flex flex-wrap items-center justify-between gap-2 ${
          isDarkMode ? 'border-[#282828] bg-[#141414]' : 'border-stone-200 bg-stone-50'
        }`}>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchTracking(true)}
              disabled={refreshing || loading}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
                isDarkMode
                  ? 'bg-[#1F1F1F] border-[#333] text-gray-200 hover:bg-[#2A2A2A]'
                  : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-100'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            {data?.isLiveActive && (
              <button
                type="button"
                onClick={() => setAutoLive((v) => !v)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  autoLive
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400'
                    : isDarkMode
                    ? 'bg-[#1F1F1F] border-[#333] text-gray-400'
                    : 'bg-white border-stone-300 text-stone-500'
                }`}
              >
                {autoLive ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{autoLive ? 'Auto Live' : 'Paused'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {data && (
              <button
                type="button"
                onClick={handleCopySummary}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  copiedSummary
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400'
                    : isDarkMode
                    ? 'bg-[#1F1F1F] border-[#333] text-gray-200 hover:bg-[#2A2A2A]'
                    : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-100'
                }`}
              >
                {copiedSummary ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedSummary ? 'Copied' : 'Copy'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-[#FF3030] hover:bg-[#E02424] text-white text-xs font-black uppercase tracking-wider cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
