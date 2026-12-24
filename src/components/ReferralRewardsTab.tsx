import React, { useState, useMemo } from 'react';
import {
  Users,
  Gift,
  Copy,
  Check,
  Sparkles,
  Wallet,
  Award,
  TrendingUp,
  RefreshCw,
  ArrowRight,
  ExternalLink,
  Share2,
  MousePointerClick,
  Coins,
  Percent,
  Clock,
} from 'lucide-react';
import { RewardTransaction } from '../types.ts';

export interface ReferralRewardsData {
  id?: number;
  userId?: number;
  referralCode: string;
  earnings: number;
  visits: number;
  config?: {
    referralCommissionEnabled: boolean;
    referralCommissionPercent: number;
    rewardPointsEnabled: boolean;
    rewardPointsPer100Order: number;
    rewardPointsPer100Deposit: number;
    rewardPointValueInr: number;
    rewardPointsMinRedeem: number;
    cashbackEnabled: boolean;
    cashbackDepositPercent: number;
    cashbackOrderPercent: number;
    cashbackMinDeposit: number;
  };
  stats?: {
    totalReferrals: number;
    referralEarnings: number;
    visits: number;
    rewardPoints: number;
    totalPointsEarned: number;
    totalPointsRedeemed: number;
    totalCashbackEarned: number;
    pointsValueInr: number;
  };
  referredUsers?: Array<{
    id: number;
    email: string;
    joinedAt: string;
  }>;
  transactions?: RewardTransaction[];
}

interface ReferralRewardsTabProps {
  data: ReferralRewardsData;
  userId?: number;
  token: string | null;
  isDarkMode: boolean;
  publicSettings: Record<string, any>;
  formatAmount: (inr: number) => string;
  onRefresh: () => Promise<void> | void;
  onRefreshProfile?: () => Promise<void> | void;
  onGoToAddFunds: () => void;
  showSuccess: (msg: string) => void;
  showError: (msg: string) => void;
}

export const ReferralRewardsTab: React.FC<ReferralRewardsTabProps> = ({
  data,
  userId,
  token,
  isDarkMode,
  publicSettings,
  formatAmount,
  onRefresh,
  onRefreshProfile,
  onGoToAddFunds,
  showSuccess,
  showError,
}) => {
  const [copiedKey, setCopiedKey] = useState<'link' | 'code' | null>(null);
  const [redeemInput, setRedeemInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const cfg = useMemo(
    () => ({
      referralCommissionEnabled: data?.config?.referralCommissionEnabled ?? publicSettings.referralCommissionEnabled !== 'disabled',
      referralCommissionPercent: data?.config?.referralCommissionPercent ?? (Number(publicSettings.referralCommissionPercent) || 5),
      rewardPointsEnabled: data?.config?.rewardPointsEnabled ?? publicSettings.rewardPointsEnabled !== 'disabled',
      rewardPointsPer100Order: data?.config?.rewardPointsPer100Order ?? (Number(publicSettings.rewardPointsPer100Order) || 10),
      rewardPointsPer100Deposit: data?.config?.rewardPointsPer100Deposit ?? (Number(publicSettings.rewardPointsPer100Deposit) || 5),
      rewardPointValueInr: data?.config?.rewardPointValueInr ?? (Number(publicSettings.rewardPointValueInr) || 0.1),
      rewardPointsMinRedeem: data?.config?.rewardPointsMinRedeem ?? (Number(publicSettings.rewardPointsMinRedeem) || 100),
      cashbackEnabled: data?.config?.cashbackEnabled ?? publicSettings.cashbackEnabled !== 'disabled',
      cashbackDepositPercent: data?.config?.cashbackDepositPercent ?? (Number(publicSettings.cashbackDepositPercent) || 2),
      cashbackOrderPercent: data?.config?.cashbackOrderPercent ?? (Number(publicSettings.cashbackOrderPercent) || 1),
      cashbackMinDeposit: data?.config?.cashbackMinDeposit ?? (Number(publicSettings.cashbackMinDeposit) || 100),
    }),
    [data?.config, publicSettings]
  );

  const stats = useMemo(
    () => ({
      totalReferrals: data?.stats?.totalReferrals ?? 0,
      referralEarnings: data?.stats?.referralEarnings ?? Number(data?.earnings || 0),
      visits: data?.stats?.visits ?? Number(data?.visits || 0),
      rewardPoints: data?.stats?.rewardPoints ?? 0,
      totalPointsEarned: data?.stats?.totalPointsEarned ?? 0,
      totalPointsRedeemed: data?.stats?.totalPointsRedeemed ?? 0,
      totalCashbackEarned: data?.stats?.totalCashbackEarned ?? 0,
      pointsValueInr: data?.stats?.pointsValueInr ?? 0,
    }),
    [data]
  );

  const referralCode = data?.referralCode || (userId ? `REF-${userId}` : 'LOADING');
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const referralLink = `${origin}/?ref=${encodeURIComponent(referralCode)}`;
  const shareText = `Join using my link and get instant cashback & rewards on every order! ${referralLink}`;
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent(referralLink)}&text=${encodeURIComponent('Join using my referral link and earn instant cashback & reward points!')}`;

  const parsedRedeemPts = Math.floor(Number(redeemInput) || 0);
  const previewCreditInr = Math.round(parsedRedeemPts * cfg.rewardPointValueInr * 100) / 100;
  const canRedeem =
    cfg.rewardPointsEnabled &&
    parsedRedeemPts >= cfg.rewardPointsMinRedeem &&
    parsedRedeemPts <= stats.rewardPoints &&
    previewCreditInr > 0 &&
    !redeeming;

  const handleCopy = (text: string, key: 'link' | 'code', message: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    showSuccess(message);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleRedeemPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (parsedRedeemPts < cfg.rewardPointsMinRedeem) {
      showError(`Minimum ${cfg.rewardPointsMinRedeem} points required to redeem.`);
      return;
    }
    if (parsedRedeemPts > stats.rewardPoints) {
      showError(`You only have ${stats.rewardPoints} reward points available.`);
      return;
    }
    setRedeeming(true);
    try {
      const res = await fetch('/api/user/rewards/redeem', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ points: parsedRedeemPts }),
      });
      const result = await res.json().catch(() => ({}));
      if (res.ok && result.success) {
        showSuccess(result.message || `Redeemed ${parsedRedeemPts} points!`);
        setRedeemInput('');
        await onRefresh();
        if (onRefreshProfile) {
          await onRefreshProfile();
        }
      } else {
        showError(result.error || 'Failed to redeem reward points.');
      }
    } catch (err: any) {
      showError(err?.message || 'Network error while redeeming points.');
    } finally {
      setRedeeming(false);
    }
  };

  const cardBase = isDarkMode
    ? 'bg-[#1C1C1C] border-[#292929] text-white shadow-xl shadow-black/40'
    : 'bg-white border-gray-200/90 text-gray-900 shadow-xs';

  const subCardBase = isDarkMode
    ? 'bg-[#141414] border-[#262626]'
    : 'bg-stone-50 border-stone-200';

  const referredUsers = data?.referredUsers || [];
  const transactions = data?.transactions || [];

  const getTxBadge = (type: string) => {
    if (type === 'referral_commission') {
      return { label: 'Commission', cls: 'bg-purple-500/15 text-purple-400 border-purple-500/30' };
    }
    if (type === 'cashback') {
      return { label: 'Cashback', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' };
    }
    if (type === 'points_earned') {
      return { label: 'Points +', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30' };
    }
    return { label: 'Redeemed', cls: 'bg-sky-500/15 text-sky-400 border-sky-500/30' };
  };

  return (
    <div className="space-y-5 sm:space-y-6 max-w-5xl">
      {/* Header Card */}
      <div className={`${cardBase} rounded-3xl p-4 sm:p-6 border space-y-5`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#FF3030] text-white flex items-center justify-center shadow-md shadow-red-950/40 shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className={`text-lg sm:text-xl font-black leading-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                {publicSettings.affiliateTitle || 'Referral & Rewards System'}
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                {publicSettings.affiliateSubtitle ||
                  `Earn ${cfg.referralCommissionPercent}% lifetime referral commission, reward points & instant cashback`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0 disabled:opacity-50 ${
              isDarkMode
                ? 'bg-[#141414] border-[#2C2C2C] text-gray-200 hover:bg-[#222222]'
                : 'bg-stone-100 border-stone-200 text-stone-700 hover:bg-stone-200'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* 5 Core KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3">
          <div className={`${subCardBase} rounded-2xl p-3.5 border`}>
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-purple-400">
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Referral Earnings</span>
            </div>
            <div className="text-lg sm:text-xl font-black font-mono mt-1.5">
              {formatAmount(stats.referralEarnings)}
            </div>
            <div className="text-[10px] text-gray-400 mt-0.5">
              {cfg.referralCommissionEnabled ? `${cfg.referralCommissionPercent}% per deposit` : 'Paused'}
            </div>
          </div>

          <div className={`${subCardBase} rounded-2xl p-3.5 border`}>
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-sky-400">
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Referred Users</span>
            </div>
            <div className="text-lg sm:text-xl font-black font-mono mt-1.5">
              {stats.totalReferrals}
            </div>
            <div className="text-[10px] text-gray-400 mt-0.5">Active signups</div>
          </div>

          <div className={`${subCardBase} rounded-2xl p-3.5 border`}>
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-400">
              <MousePointerClick className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Link Visits</span>
            </div>
            <div className="text-lg sm:text-xl font-black font-mono mt-1.5">
              {stats.visits}
            </div>
            <div className="text-[10px] text-gray-400 mt-0.5">Tracked clicks</div>
          </div>

          <div className={`${subCardBase} rounded-2xl p-3.5 border`}>
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
              <Coins className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Reward Points</span>
            </div>
            <div className="text-lg sm:text-xl font-black font-mono mt-1.5">
              {stats.rewardPoints.toLocaleString()}
            </div>
            <div className="text-[10px] text-amber-400/90 mt-0.5 font-mono">
              ≈ {formatAmount(stats.pointsValueInr)}
            </div>
          </div>

          <div className={`${subCardBase} rounded-2xl p-3.5 border col-span-2 lg:col-span-1`}>
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
              <Percent className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Cashback Earned</span>
            </div>
            <div className="text-lg sm:text-xl font-black font-mono mt-1.5 text-emerald-400">
              {formatAmount(stats.totalCashbackEarned)}
            </div>
            <div className="text-[10px] text-gray-400 mt-0.5">
              {cfg.cashbackEnabled ? `${cfg.cashbackDepositPercent}% deposit · ${cfg.cashbackOrderPercent}% order` : 'Paused'}
            </div>
          </div>
        </div>

        {/* Referral Link & Share Section */}
        <div className={`p-4 sm:p-5 rounded-2xl border space-y-3.5 ${
          isDarkMode ? 'bg-[#141414] border-[#2C2422]' : 'bg-red-50/60 border-red-200/80'
        }`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className={`text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${
              isDarkMode ? 'text-[#FF4D4D]' : 'text-red-700'
            }`}>
              <Share2 className="w-3.5 h-3.5" />
              <span>Your Referral Link &amp; Code</span>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(referralCode, 'code', 'Referral code copied!')}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                isDarkMode
                  ? 'bg-[#1C1C1C] border-[#333] text-amber-300 hover:border-amber-500/40'
                  : 'bg-white border-stone-300 text-stone-800 hover:border-amber-500'
              }`}
            >
              <span>Code: {referralCode}</span>
              {copiedKey === 'code' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="text"
              readOnly
              value={referralLink}
              className={`flex-1 min-w-0 px-4 py-2.5 rounded-xl font-mono text-xs font-bold border focus:outline-none ${
                isDarkMode
                  ? 'bg-[#0E0E0E] border-[#2A2A2A] text-white'
                  : 'bg-white border-red-200 text-gray-900'
              }`}
            />
            <button
              type="button"
              onClick={() => handleCopy(referralLink, 'link', 'Referral link copied!')}
              className="px-4 py-2.5 rounded-xl bg-[#FF3030] hover:bg-[#E02424] text-white font-black text-xs uppercase tracking-wider shadow-md shadow-red-950/40 cursor-pointer transition-all shrink-0 flex items-center justify-center gap-1.5 active:scale-95"
            >
              {copiedKey === 'link' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'link' ? 'Copied' : 'Copy Link'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/35 text-emerald-400 text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Share on WhatsApp</span>
            </a>
            <a
              href={telegramShareUrl}
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-1.5 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/35 text-sky-400 text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Share on Telegram</span>
            </a>
          </div>
        </div>

        {/* How It Works — 3 Steps */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              step: '01',
              title: 'Share Your Link',
              desc: 'Send your unique referral link on WhatsApp, Telegram, YouTube, or Instagram.',
              icon: Share2,
              accent: 'text-purple-400 bg-purple-500/15',
            },
            {
              step: '02',
              title: 'Friends Join & Deposit',
              desc: 'When someone signs up via your link and adds funds, tracking happens automatically.',
              icon: Users,
              accent: 'text-sky-400 bg-sky-500/15',
            },
            {
              step: '03',
              title: 'Earn Lifetime Rewards',
              desc: `Receive ${cfg.referralCommissionPercent}% commission straight in your wallet on every deposit forever.`,
              icon: Wallet,
              accent: 'text-emerald-400 bg-emerald-500/15',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className={`${subCardBase} rounded-2xl p-4 border flex items-start gap-3`}>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${item.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-mono font-bold text-gray-500">STEP {item.step}</div>
                  <div className={`text-xs font-extrabold mt-0.5 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                    {item.title}
                  </div>
                  <p className="text-[11px] text-gray-400 mt-1 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Reward Points + Cashback System Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Reward Points Redemption Card */}
        <div className={`${cardBase} rounded-3xl p-4 sm:p-6 border space-y-4`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h3 className={`text-sm sm:text-base font-black ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                  Reward Points
                </h3>
                <p className="text-[11px] text-gray-400">
                  Convert earned points straight into wallet balance
                </p>
              </div>
            </div>
            <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase border ${
              cfg.rewardPointsEnabled
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                : 'bg-gray-500/15 text-gray-400 border-gray-500/30'
            }`}>
              {cfg.rewardPointsEnabled ? 'Active' : 'Paused'}
            </span>
          </div>

          <div className={`${subCardBase} rounded-2xl p-3.5 border grid grid-cols-3 gap-2 text-center`}>
            <div>
              <div className="text-[10px] text-gray-400 font-semibold">Available</div>
              <div className="text-base font-black font-mono text-amber-400">{stats.rewardPoints}</div>
            </div>
            <div>
              <div className="text-[10px] text-gray-400 font-semibold">Total Earned</div>
              <div className="text-base font-black font-mono">{stats.totalPointsEarned}</div>
            </div>
            <div>
              <div className="text-[10px] text-gray-400 font-semibold">Redeemed</div>
              <div className="text-base font-black font-mono text-sky-400">{stats.totalPointsRedeemed}</div>
            </div>
          </div>

          <div className="text-[11px] text-gray-400 space-y-1">
            <div className="flex items-center justify-between">
              <span>Earn on Orders</span>
              <span className="font-mono font-bold text-amber-400">{cfg.rewardPointsPer100Order} pts / ₹100</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Earn on Deposits</span>
              <span className="font-mono font-bold text-amber-400">{cfg.rewardPointsPer100Deposit} pts / ₹100</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Conversion Rate</span>
              <span className="font-mono font-bold text-emerald-400">
                1 pt = ₹{cfg.rewardPointValueInr} (Min {cfg.rewardPointsMinRedeem} pts)
              </span>
            </div>
          </div>

          <form onSubmit={handleRedeemPoints} className="space-y-2.5 pt-1">
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={cfg.rewardPointsMinRedeem}
                step="1"
                value={redeemInput}
                onChange={(e) => setRedeemInput(e.target.value)}
                placeholder={`Points to redeem (min ${cfg.rewardPointsMinRedeem})`}
                className={`flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border text-xs font-mono font-bold focus:outline-none focus:border-amber-500 ${
                  isDarkMode
                    ? 'bg-[#0E0E0E] border-[#2A2A2A] text-white placeholder-gray-500'
                    : 'bg-white border-stone-300 text-gray-900 placeholder-gray-400'
                }`}
              />
              <button
                type="button"
                onClick={() => setRedeemInput(String(stats.rewardPoints || ''))}
                className={`px-3 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-all shrink-0 ${
                  isDarkMode
                    ? 'bg-[#141414] border-[#333] text-amber-300 hover:bg-[#222]'
                    : 'bg-stone-100 border-stone-300 text-stone-700 hover:bg-stone-200'
                }`}
              >
                Max
              </button>
            </div>

            {parsedRedeemPts > 0 && (
              <div className="text-[11px] font-semibold text-emerald-400 flex items-center justify-between px-1">
                <span>You will receive in wallet:</span>
                <span className="font-mono font-black">{formatAmount(previewCreditInr)}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!canRedeem}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.99]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{redeeming ? 'Redeeming...' : 'Redeem Points to Wallet'}</span>
            </button>
          </form>
        </div>

        {/* Cashback System Card */}
        <div className={`${cardBase} rounded-3xl p-4 sm:p-6 border flex flex-col justify-between gap-4`}>
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                  <Percent className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`text-sm sm:text-base font-black ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                    Cashback System
                  </h3>
                  <p className="text-[11px] text-gray-400">
                    Automatic instant cashback credited directly to your wallet
                  </p>
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase border ${
                cfg.cashbackEnabled
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : 'bg-gray-500/15 text-gray-400 border-gray-500/30'
              }`}>
                {cfg.cashbackEnabled ? 'Active' : 'Paused'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className={`${subCardBase} rounded-2xl p-4 border space-y-1`}>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                  Deposit Cashback
                </div>
                <div className="text-2xl font-black font-mono text-emerald-400">
                  {cfg.cashbackDepositPercent}%
                </div>
                <p className="text-[11px] text-gray-400">
                  On deposits of {formatAmount(cfg.cashbackMinDeposit)} or more (auto-credited instantly)
                </p>
              </div>

              <div className={`${subCardBase} rounded-2xl p-4 border space-y-1`}>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-purple-400">
                  Order Cashback
                </div>
                <div className="text-2xl font-black font-mono text-purple-400">
                  {cfg.cashbackOrderPercent}%
                </div>
                <p className="text-[11px] text-gray-400">
                  Instant wallet cashback returned automatically on every order you place
                </p>
              </div>
            </div>

            <div className={`${subCardBase} rounded-2xl p-3.5 border flex items-center justify-between gap-2`}>
              <div>
                <div className="text-[10px] font-bold uppercase text-gray-400">Total Cashback Received</div>
                <div className="text-lg font-black font-mono text-emerald-400">
                  {formatAmount(stats.totalCashbackEarned)}
                </div>
              </div>
              <button
                type="button"
                onClick={onGoToAddFunds}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 shrink-0"
              >
                <span>Add Funds</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <p className="text-[11px] text-gray-500 leading-relaxed">
            Referral commissions, deposit cashback, and order cashback are credited automatically to your main wallet and can be used immediately on any SMM service.
          </p>
        </div>
      </div>

      {/* Referred Friends & Activity History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`${cardBase} rounded-3xl p-4 sm:p-6 border lg:col-span-5 space-y-3.5`}>
          <div className="flex items-center justify-between">
            <h3 className={`text-sm font-black flex items-center gap-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
              <Users className="w-4 h-4 text-sky-400" />
              <span>Referred Friends</span>
            </h3>
            <span className="text-[11px] font-mono font-bold text-gray-400">
              {referredUsers.length} total
            </span>
          </div>

          {referredUsers.length === 0 ? (
            <div className={`${subCardBase} rounded-2xl p-6 border text-center space-y-1.5`}>
              <Users className="w-6 h-6 mx-auto text-gray-500" />
              <div className="text-xs font-bold text-gray-400">No referred users yet</div>
              <p className="text-[11px] text-gray-500">Share your referral link above to start earning commissions.</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {referredUsers.map((r) => (
                <div
                  key={r.id}
                  className={`${subCardBase} rounded-xl px-3.5 py-2.5 border flex items-center justify-between gap-2 text-xs`}
                >
                  <span className="font-mono font-semibold truncate">{r.email}</span>
                  <span className="text-[10px] text-gray-400 whitespace-nowrap shrink-0">
                    {new Date(r.joinedAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={`${cardBase} rounded-3xl p-4 sm:p-6 border lg:col-span-7 space-y-3.5`}>
          <div className="flex items-center justify-between">
            <h3 className={`text-sm font-black flex items-center gap-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
              <Clock className="w-4 h-4 text-amber-400" />
              <span>Rewards &amp; Commission History</span>
            </h3>
            <span className="text-[11px] font-mono font-bold text-gray-400">
              Latest {transactions.length}
            </span>
          </div>

          {transactions.length === 0 ? (
            <div className={`${subCardBase} rounded-2xl p-6 border text-center space-y-1.5`}>
              <Gift className="w-6 h-6 mx-auto text-gray-500" />
              <div className="text-xs font-bold text-gray-400">No rewards activity yet</div>
              <p className="text-[11px] text-gray-500">
                Place orders, add funds, or refer friends to earn commissions, cashback &amp; points.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {transactions.map((tx) => {
                const badge = getTxBadge(tx.type);
                return (
                  <div
                    key={tx.id}
                    className={`${subCardBase} rounded-xl px-3.5 py-2.5 border flex items-center justify-between gap-3 text-xs`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${badge.cls}`}>
                          {badge.label}
                        </span>
                        <span className={`font-semibold truncate ${isDarkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                          {tx.description}
                        </span>
                      </div>
                      <div className="text-[10px] text-gray-500 mt-0.5">
                        {new Date(tx.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <div className="text-right font-mono font-black whitespace-nowrap shrink-0">
                      {tx.amount > 0 && (
                        <div className="text-emerald-400">+{formatAmount(tx.amount)}</div>
                      )}
                      {tx.points !== 0 && (
                        <div className={tx.points > 0 ? 'text-amber-400' : 'text-sky-400'}>
                          {tx.points > 0 ? `+${tx.points}` : tx.points} pts
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
