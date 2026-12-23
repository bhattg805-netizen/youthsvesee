import React, { useState, useEffect } from 'react';
import {
  Wallet,
  Zap,
  CheckCircle,
  AlertCircle,
  Clock,
  XCircle,
  Copy,
  Check,
  Smartphone,
  ShieldCheck,
  RefreshCw,
  ArrowRight,
  Edit3,
  CreditCard,
  Coins,
  ExternalLink,
  Timer,
  Download,
} from 'lucide-react';
import type { CryptoGatewayConfig, CryptoTransaction, PaytmGatewayConfig, PaytmTransaction } from '../types';

interface AddFundsSectionProps {
  token: string;
  user: any;
  publicSettings: any;
  onRefreshProfile: () => void;
  isDarkMode: boolean;
  currency: string;
  formatAmount: (val: number) => string;
}

export const AddFundsSection: React.FC<AddFundsSectionProps> = ({
  token,
  user,
  publicSettings,
  onRefreshProfile,
  isDarkMode,
  formatAmount,
}) => {
  // Amount state (empty by default so user enters amount first)
  const [amount, setAmount] = useState<string>('');
  const [lockedAmount, setLockedAmount] = useState<number | null>(null);
  const [isQrGenerated, setIsQrGenerated] = useState<boolean>(false);
  const [generatingQr, setGeneratingQr] = useState<boolean>(false);

  // UTR & verification states
  const [utr, setUtr] = useState<string>('');
  const [orderRef, setOrderRef] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [pendingMsg, setPendingMsg] = useState<string>('');
  const [payments, setPayments] = useState<any[]>([]);
  const [copiedText, setCopiedText] = useState<string>('');
  const [qrType, setQrType] = useState<'bharatpe' | 'dynamic'>('bharatpe');
  const [downloadingQr, setDownloadingQr] = useState<boolean>(false);
  const [qrSaved, setQrSaved] = useState<boolean>(false);

  // Payment Gateway Method Switcher ('bharatpe' default preserved)
  const [paymentMethod, setPaymentMethod] = useState<'bharatpe' | 'phonepe' | 'paytm' | 'crypto'>('bharatpe');

  // Crypto Merchant Payment Gateway States
  const [cryptoConfig, setCryptoConfig] = useState<CryptoGatewayConfig | null>(null);
  const [cryptoAmount, setCryptoAmount] = useState<string>('');
  const [selectedCryptoNetwork, setSelectedCryptoNetwork] = useState<string>('TRC20');
  const [creatingCryptoInvoice, setCreatingCryptoInvoice] = useState<boolean>(false);
  const [cryptoError, setCryptoError] = useState<string>('');
  const [cryptoSuccess, setCryptoSuccess] = useState<string>('');
  const [activeCryptoInvoice, setActiveCryptoInvoice] = useState<CryptoTransaction | null>(null);
  const [cryptoTransactions, setCryptoTransactions] = useState<CryptoTransaction[]>([]);
  const [pollingCryptoStatus, setPollingCryptoStatus] = useState<boolean>(false);
  const [countdownLabel, setCountdownLabel] = useState<string>('');

  // Paytm Merchant Payment Gateway States
  const [paytmConfig, setPaytmConfig] = useState<PaytmGatewayConfig | null>(null);
  const [paytmAmount, setPaytmAmount] = useState<string>('');
  const [creatingPaytmOrder, setCreatingPaytmOrder] = useState<boolean>(false);
  const [paytmError, setPaytmError] = useState<string>('');
  const [paytmSuccess, setPaytmSuccess] = useState<string>('');
  const [activePaytmOrder, setActivePaytmOrder] = useState<PaytmTransaction | null>(null);
  const [paytmTransactions, setPaytmTransactions] = useState<PaytmTransaction[]>([]);
  const [pollingPaytmStatus, setPollingPaytmStatus] = useState<boolean>(false);
  const [paytmCountdownLabel, setPaytmCountdownLabel] = useState<string>('');

  // BharatPe & PhonePe Merchant Details / Status from Backend / Admin Settings
  const bharatpeMerchantName = publicSettings?.bharatpeMerchantName || publicSettings?.allUpiMerchantName || 'PRIYA';
  const bharatpeVpa = publicSettings?.bharatpeVpa || publicSettings?.allUpiVpa || 'BHARATPE2H0D0Q1Y4T29351@unitype';
  const isBharatpeEnabled = publicSettings?.bharatpeStatus !== 'unlinked';
  const isPhonepeEnabled = publicSettings?.phonepeStatus === 'enabled';
  const isPhonepeBonusEnabled = publicSettings?.phonepeBonusStatus === 'enabled';
  const isPaytmEnabled = publicSettings?.paytmStatus !== 'disabled';
  const isCryptoEnabled = publicSettings?.cryptoStatus !== 'disabled';
  const phonepeTitle = publicSettings?.phonepeTitle || 'PhonePe UPI';
  const phonepeMerchantName = publicSettings?.phonepeMerchantName || 'YouthSMM PhonePe';
  const phonepeVpa = (publicSettings?.phonepeVpa || '8795005604@ybl').trim();
  const phonepeQrUrl = publicSettings?.phonepeQrUrl?.trim()
    ? publicSettings.phonepeQrUrl.trim()
    : `https://api.qrserver.com/v1/create-qr-code/?size=350x350&data=${encodeURIComponent(
        `upi://pay?pa=${phonepeVpa}&pn=${encodeURIComponent(phonepeMerchantName)}&cu=INR`
      )}`;
  const phonepeBonusPercent = publicSettings?.phonepeBonusPercent || '2';
  const phonepeBonusMinAmount = publicSettings?.phonepeBonusMinAmount || '1000';

  useEffect(() => {
    if (paymentMethod === 'phonepe' && !isPhonepeEnabled) {
      setPaymentMethod(isBharatpeEnabled ? 'bharatpe' : isPaytmEnabled ? 'paytm' : isCryptoEnabled ? 'crypto' : 'bharatpe');
    } else if (paymentMethod === 'bharatpe' && !isBharatpeEnabled) {
      if (isPhonepeEnabled) setPaymentMethod('phonepe');
      else if (isPaytmEnabled) setPaymentMethod('paytm');
      else if (isCryptoEnabled) setPaymentMethod('crypto');
    }
  }, [paymentMethod, isPhonepeEnabled, isBharatpeEnabled, isPaytmEnabled, isCryptoEnabled]);

  // Fetch payments list
  const fetchPayments = async () => {
    try {
      const res = await fetch('/api/user/payments', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setPayments(data);
      }
    } catch (err) {
      console.error('Error fetching payments:', err);
    }
  };

  const fetchCryptoConfig = async () => {
    try {
      const res = await fetch('/api/user/crypto/config', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data: CryptoGatewayConfig = await res.json();
        setCryptoConfig(data);
        if (data.networks && data.networks.length > 0 && !data.networks.some((n) => n.id === selectedCryptoNetwork)) {
          setSelectedCryptoNetwork(data.networks[0].id);
        }
      }
    } catch (err) {
      console.error('Error loading crypto config:', err);
    }
  };

  const fetchCryptoTransactions = async () => {
    try {
      const res = await fetch('/api/user/crypto/transactions', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data: CryptoTransaction[] = await res.json();
        setCryptoTransactions(data);
      }
    } catch (err) {
      console.error('Error loading crypto transactions:', err);
    }
  };

  const fetchPaytmConfig = async () => {
    try {
      const res = await fetch('/api/user/paytm/config', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data: PaytmGatewayConfig = await res.json();
        setPaytmConfig(data);
      }
    } catch (err) {
      console.error('Error loading Paytm config:', err);
    }
  };

  const fetchPaytmTransactions = async () => {
    try {
      const res = await fetch('/api/user/paytm/transactions', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data: PaytmTransaction[] = await res.json();
        setPaytmTransactions(data);
      }
    } catch (err) {
      console.error('Error loading Paytm transactions:', err);
    }
  };

  const cryptoFetchedRef = React.useRef(false);
  const paytmFetchedRef = React.useRef(false);

  useEffect(() => {
    cryptoFetchedRef.current = false;
    paytmFetchedRef.current = false;
    fetchPayments();

    try {
      const params = new URLSearchParams(window.location.search);
      const returnedOrder = params.get('paytm_order');
      const returnedErr = params.get('paytm_error');
      if (returnedOrder) {
        setPaymentMethod('paytm');
        paytmFetchedRef.current = true;
        fetchPaytmConfig();
        fetchPaytmTransactions();
        checkActivePaytmStatus(returnedOrder, false);
      } else if (returnedErr) {
        setPaymentMethod('paytm');
        paytmFetchedRef.current = true;
        fetchPaytmConfig();
        fetchPaytmTransactions();
        setPaytmError('Paytm signature verification failed or order was cancelled.');
      }
    } catch {}
  }, [token]);

  useEffect(() => {
    if (paymentMethod === 'crypto' && !cryptoFetchedRef.current) {
      cryptoFetchedRef.current = true;
      fetchCryptoConfig();
      fetchCryptoTransactions();
    } else if (paymentMethod === 'paytm' && !paytmFetchedRef.current) {
      paytmFetchedRef.current = true;
      fetchPaytmConfig();
      fetchPaytmTransactions();
    }
  }, [paymentMethod, token]);

  // Countdown timer for active crypto invoice expiration
  useEffect(() => {
    if (!activeCryptoInvoice?.expiresAt || !['pending', 'confirming'].includes(activeCryptoInvoice.status)) {
      setCountdownLabel('');
      return;
    }
    const updateTimer = () => {
      const diffMs = new Date(activeCryptoInvoice.expiresAt!).getTime() - Date.now();
      if (diffMs <= 0) {
        setCountdownLabel('00:00');
        return;
      }
      const mins = Math.floor(diffMs / 60000);
      const secs = Math.floor((diffMs % 60000) / 1000);
      setCountdownLabel(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [activeCryptoInvoice]);

  const checkActiveCryptoStatus = async (orderIdToCheck: string, silent = false) => {
    if (!orderIdToCheck) return;
    if (!silent) setPollingCryptoStatus(true);
    try {
      const res = await fetch(`/api/user/crypto/status/${encodeURIComponent(orderIdToCheck)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.transaction) {
        setActiveCryptoInvoice(data.transaction);
        setCryptoTransactions((prev) =>
          prev.some((t) => t.orderId === data.transaction.orderId)
            ? prev.map((t) => (t.orderId === data.transaction.orderId ? data.transaction : t))
            : [data.transaction, ...prev]
        );
        if (data.transaction.status === 'completed') {
          const usdtPaid = Number(data.transaction.cryptoAmount ?? data.transaction.usdAmount).toFixed(2);
          setCryptoSuccess(
            `Crypto Payment Confirmed! ${usdtPaid} USDT verified and credited to your YouthSMM wallet.`
          );
          onRefreshProfile();
          fetchPayments();
          fetchCryptoTransactions();
        }
      }
    } catch (err) {
      if (!silent) setCryptoError('Unable to check payment status right now. Please try again.');
    } finally {
      if (!silent) setPollingCryptoStatus(false);
    }
  };

  // Automatic status polling while invoice is Pending or Confirming
  useEffect(() => {
    if (
      paymentMethod !== 'crypto' ||
      !activeCryptoInvoice ||
      !['pending', 'confirming'].includes(activeCryptoInvoice.status)
    ) {
      return;
    }
    const poll = setInterval(() => {
      checkActiveCryptoStatus(activeCryptoInvoice.orderId, true);
    }, 8000);
    return () => clearInterval(poll);
  }, [paymentMethod, activeCryptoInvoice?.orderId, activeCryptoInvoice?.status]);

  const handleCreateCryptoInvoice = async () => {
    setCryptoError('');
    setCryptoSuccess('');
    const amtUsdt = parseFloat(cryptoAmount);
    const minUsdt = cryptoConfig?.minDepositUsdt || 1;
    if (isNaN(amtUsdt) || amtUsdt < minUsdt) {
      setCryptoError(`Minimum Crypto deposit amount is ${minUsdt} USDT.`);
      return;
    }

    setCreatingCryptoInvoice(true);
    try {
      const res = await fetch('/api/user/crypto/create-invoice', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          usdtAmount: amtUsdt,
          network: selectedCryptoNetwork,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.transaction) {
        setCryptoError(data.error || 'Could not generate crypto payment invoice.');
      } else {
        setActiveCryptoInvoice(data.transaction);
        fetchCryptoTransactions();
      }
    } catch (err) {
      setCryptoError('Network error generating crypto invoice. Please try again.');
    } finally {
      setCreatingCryptoInvoice(false);
    }
  };

  // Countdown timer for active Paytm order expiration
  useEffect(() => {
    if (!activePaytmOrder?.expiresAt || !['pending', 'confirming'].includes(activePaytmOrder.status)) {
      setPaytmCountdownLabel('');
      return;
    }
    const updateTimer = () => {
      const diffMs = new Date(activePaytmOrder.expiresAt!).getTime() - Date.now();
      if (diffMs <= 0) {
        setPaytmCountdownLabel('00:00');
        return;
      }
      const mins = Math.floor(diffMs / 60000);
      const secs = Math.floor((diffMs % 60000) / 1000);
      setPaytmCountdownLabel(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [activePaytmOrder]);

  const checkActivePaytmStatus = async (orderIdToCheck: string, silent = false) => {
    if (!orderIdToCheck) return;
    if (!silent) setPollingPaytmStatus(true);
    try {
      const res = await fetch(`/api/user/paytm/status/${encodeURIComponent(orderIdToCheck)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.transaction) {
        setActivePaytmOrder(data.transaction);
        setPaytmTransactions((prev) =>
          prev.some((t) => t.orderId === data.transaction.orderId)
            ? prev.map((t) => (t.orderId === data.transaction.orderId ? data.transaction : t))
            : [data.transaction, ...prev]
        );
        if (data.transaction.status === 'completed') {
          setPaytmSuccess(
            `Paytm Payment Confirmed! ₹${Number(data.transaction.amount).toFixed(2)} verified and credited to your YouthSMM wallet.`
          );
          onRefreshProfile();
          fetchPayments();
          fetchPaytmTransactions();
        } else if (data.transaction.status === 'failed') {
          setPaytmError(data.transaction.respMsg || 'Paytm payment failed or declined.');
        }
      }
    } catch (err) {
      if (!silent) setPaytmError('Unable to check Paytm payment status right now. Please try again.');
    } finally {
      if (!silent) setPollingPaytmStatus(false);
    }
  };

  // Automatic status polling while Paytm QR order is Pending or Confirming
  useEffect(() => {
    if (
      paymentMethod !== 'paytm' ||
      !activePaytmOrder ||
      !['pending', 'confirming'].includes(activePaytmOrder.status)
    ) {
      return;
    }
    const poll = setInterval(() => {
      checkActivePaytmStatus(activePaytmOrder.orderId, true);
    }, 4000);
    return () => clearInterval(poll);
  }, [paymentMethod, activePaytmOrder?.orderId, activePaytmOrder?.status]);

  const handleCreatePaytmOrder = async () => {
    setPaytmError('');
    setPaytmSuccess('');
    const amt = parseFloat(paytmAmount);
    const minInr = paytmConfig?.minDepositInr || 10;
    if (isNaN(amt) || amt < minInr) {
      setPaytmError(`Minimum Paytm deposit amount is ₹${minInr}.`);
      return;
    }

    setCreatingPaytmOrder(true);
    try {
      const res = await fetch('/api/user/paytm/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ amount: amt }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.transaction) {
        setPaytmError(data.error || 'Could not initiate Paytm payment order.');
      } else {
        setActivePaytmOrder(data.transaction);
        fetchPaytmTransactions();
      }
    } catch (err) {
      setPaytmError('Network error initiating Paytm payment order. Please try again.');
    } finally {
      setCreatingPaytmOrder(false);
    }
  };

  const handleCopy = (text: string, label: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(''), 2000);
  };

  // Step 1: User enters amount, then clicks "Generate QR" to show QR and UTR box
  const handleGenerateQr = async (customAmt?: number) => {
    setErrorMsg('');
    setSuccessMsg('');
    setPendingMsg('');

    const amtToUse = customAmt !== undefined ? customAmt : parseFloat(amount);
    if (isNaN(amtToUse) || amtToUse < 10) {
      setErrorMsg('Please enter a valid deposit amount of at least ₹10.');
      return;
    }

    setGeneratingQr(true);
    setLockedAmount(amtToUse);
    setAmount(amtToUse.toString());

    try {
      const res = await fetch('/api/user/deposit/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ amount: amtToUse }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setOrderRef(data.orderRef || `BPE-${Date.now().toString().slice(-6)}`);
      } else {
        setOrderRef(`BPE-${Date.now().toString().slice(-6)}`);
      }
    } catch (e) {
      setOrderRef(`BPE-${Date.now().toString().slice(-6)}`);
    } finally {
      setGeneratingQr(false);
      setIsQrGenerated(true);
    }
  };

  // Go back and edit amount
  const handleResetQr = () => {
    setIsQrGenerated(false);
    setLockedAmount(null);
    setUtr('');
    setErrorMsg('');
    setSuccessMsg('');
    setPendingMsg('');
  };

  // Dynamic UPI Payload for the active locked amount (keep '@' unencoded in pa= for UPI app compatibility)
  const activeAmountVal = lockedAmount || parseFloat(amount) || 10;
  const cleanBharatpeVpa = bharatpeVpa.trim();
  const noteText = orderRef ? orderRef : `Deposit-${user?.id || 'User'}`;
  const activeUpiPayload = `upi://pay?pa=${cleanBharatpeVpa}&pn=${encodeURIComponent(bharatpeMerchantName)}&am=${activeAmountVal.toFixed(2)}&cu=INR&tn=${encodeURIComponent(noteText)}`;
  const dynamicQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=350x350&data=${encodeURIComponent(activeUpiPayload)}`;
  const officialBharatPeQrUrl = publicSettings?.bharatpeQrUrl?.trim()
    ? publicSettings.bharatpeQrUrl.trim()
    : `https://api.qrserver.com/v1/create-qr-code/?size=350x350&data=${encodeURIComponent(
        `upi://pay?pa=${cleanBharatpeVpa}&pn=${encodeURIComponent(bharatpeMerchantName)}&cu=INR&tn=YouthSMM`
      )}`;
  const activeQrUrl = qrType === 'bharatpe' ? officialBharatPeQrUrl : dynamicQrUrl;

  const handleDownloadQrForUrl = async (url: string, filename: string) => {
    if (downloadingQr || !url) return;
    setDownloadingQr(true);
    setQrSaved(false);
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('QR fetch failed');
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
      setQrSaved(true);
      setTimeout(() => setQrSaved(false), 2500);
    } catch {
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      setDownloadingQr(false);
    }
  };

  const handleDownloadQr = () =>
    handleDownloadQrForUrl(activeQrUrl, `youthsmm-bharatpe-qr-${Math.round(activeAmountVal)}.png`);

  // Step 2: Submit 12-Digit UTR for Automated Verification
  const handleVerifyPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setPendingMsg('');

    const depositAmt = paymentMethod === 'phonepe' ? parseFloat(amount) : (lockedAmount || parseFloat(amount));
    if (isNaN(depositAmt) || depositAmt < 10) {
      setErrorMsg('Please enter a valid deposit amount (minimum ₹10).');
      return;
    }

    const cleanUtr = utr.trim().replace(/\D/g, '');
    if (cleanUtr.length !== 12) {
      setErrorMsg('Invalid UTR format. Bank Reference Number (UTR) must be exactly 12 digits from your UPI payment receipt.');
      return;
    }

    // Anti-fake checks
    const isRepeated = /^(\d)\1{11}$/.test(cleanUtr);
    const isSequential = '01234567890123456789'.includes(cleanUtr) || '98765432109876543210'.includes(cleanUtr);
    if (isRepeated || isSequential) {
      setErrorMsg('Fake or test UTR detected. Please enter your genuine 12-digit UPI bank reference number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/user/deposit/submit-utr', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          orderRef: orderRef || undefined,
          utr: cleanUtr,
          amount: depositAmt,
          paymentMethod: paymentMethod === 'phonepe' ? 'PhonePe UPI' : 'BharatPe UPI QR',
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Payment could not be verified. Please check your UTR and try again.');
      } else if (data.isPending || data.status === 'pending') {
        setPendingMsg(data.message || `UTR #${cleanUtr} submitted successfully! Your payment is recorded and will be credited upon confirmation.`);
        setUtr('');
        onRefreshProfile();
        fetchPayments();
      } else {
        const addedAmount = data.amount ? `₹${data.amount}` : `₹${depositAmt}`;
        setSuccessMsg(data.message || `Payment Verified ✓ ${addedAmount} added successfully to your wallet!`);
        setUtr('');
        onRefreshProfile();
        fetchPayments();
      }
    } catch (err) {
      setErrorMsg('Network error while verifying UTR. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickAmounts = [50, 100, 200, 500, 1000, 2000];
  const cleanUtrDigits = utr.trim().replace(/\D/g, '');

  return (
    <div className="w-full max-w-3xl mx-auto pb-12 space-y-6 min-w-0 animate-in fade-in">
      {/* Top Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center space-x-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#FF3030] text-white flex items-center justify-center shadow-lg shadow-red-950/40 shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h1 className={`text-xl sm:text-2xl font-black ${isDarkMode ? 'text-white' : 'text-gray-900'} tracking-tight`}>
              Add Funds
            </h1>
            <p className={`text-xs font-semibold ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
              Enter amount to generate UPI QR code & submit 12-digit UTR for instant credit
            </p>
          </div>
        </div>

        {/* Current Balance Pill */}
        <div className={`px-4 py-2 rounded-2xl border flex items-center space-x-2.5 ${
          isDarkMode ? 'bg-[#1C1C1C] border-[#292929]' : 'bg-white border-gray-200'
        } shadow-xs`}>
          <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Your Balance:</span>
          <span className="font-mono font-black text-emerald-400 text-base">
            {formatAmount(user?.balance || 0)}
          </span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* UNIFIED PAYMENT CARD                                                      */}
      {/* ========================================================================= */}
      <div className={`${isDarkMode ? 'bg-[#1C1C1C] border-[#292929] text-white shadow-xl shadow-black/40' : 'bg-white border-gray-200'} rounded-3xl p-5 sm:p-8 border w-full min-w-0 space-y-6`}>
        
        {/* Gateway Method Selector */}
        <div className="flex items-center justify-between flex-wrap gap-2 pb-4 border-b border-white/5">
          <div className="flex items-center gap-2 flex-wrap">
            {isBharatpeEnabled && (
              <button
                type="button"
                onClick={() => setPaymentMethod('bharatpe')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center space-x-1.5 border transition-all cursor-pointer ${
                  paymentMethod === 'bharatpe'
                    ? 'bg-[#FF3030]/15 text-[#FF3030] border-[#FF3030]/30 shadow-xs'
                    : isDarkMode
                    ? 'bg-[#141414] border-[#292929] text-gray-400 hover:text-white'
                    : 'bg-gray-50 border-gray-200 text-gray-600 hover:text-gray-900'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>BharatPe Instant UPI</span>
              </button>
            )}

            {isPhonepeEnabled && (
              <button
                type="button"
                onClick={() => setPaymentMethod('phonepe')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center space-x-1.5 border transition-all cursor-pointer ${
                  paymentMethod === 'phonepe'
                    ? 'bg-purple-500/15 text-purple-400 border-purple-500/40 shadow-xs'
                    : isDarkMode
                    ? 'bg-[#141414] border-[#292929] text-gray-400 hover:text-white'
                    : 'bg-gray-50 border-gray-200 text-gray-600 hover:text-gray-900'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>{phonepeTitle}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setPaymentMethod('paytm')}
              className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center space-x-1.5 border transition-all cursor-pointer ${
                paymentMethod === 'paytm'
                  ? 'bg-[#00BAF2]/15 text-[#00BAF2] border-[#00BAF2]/40 shadow-xs'
                  : isDarkMode
                  ? 'bg-[#141414] border-[#292929] text-gray-400 hover:text-white'
                  : 'bg-gray-50 border-gray-200 text-gray-600 hover:text-gray-900'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>{paytmConfig?.title || 'Paytm Payment'}</span>
            </button>

            <button
              type="button"
              onClick={() => setPaymentMethod('crypto')}
              className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center space-x-1.5 border transition-all cursor-pointer ${
                paymentMethod === 'crypto'
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 shadow-xs'
                  : isDarkMode
                  ? 'bg-[#141414] border-[#292929] text-gray-400 hover:text-white'
                  : 'bg-gray-50 border-gray-200 text-gray-600 hover:text-gray-900'
              }`}
            >
              <Coins className="w-3.5 h-3.5" />
              <span>Crypto Payment</span>
            </button>
          </div>

          {paymentMethod === 'bharatpe' ? (
            <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Zero Fee • Instant UTR Credit</span>
            </span>
          ) : paymentMethod === 'phonepe' ? (
            <span className="text-xs font-bold text-purple-400 bg-purple-500/10 border border-purple-500/25 px-3 py-1 rounded-full flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
              <span>PhonePe QR • Instant UTR Credit</span>
            </span>
          ) : paymentMethod === 'paytm' ? (
            <span className="text-xs font-bold text-[#00BAF2] bg-[#00BAF2]/10 border border-[#00BAF2]/25 px-3 py-1 rounded-full flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-[#00BAF2] animate-pulse" />
              <span>Paytm QR • Auto Verify &amp; Credit</span>
            </span>
          ) : (
            <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>USDT (TRC20 / BEP20) • Auto Credit</span>
            </span>
          )}
        </div>

        {/* ======================================================================= */}
        {/* PHONEPE UPI PAYMENT FLOW (Controlled by Admin phonepeStatus Toggle)     */}
        {/* ======================================================================= */}
        {paymentMethod === 'phonepe' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {!isPhonepeEnabled ? (
              <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs flex items-start space-x-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>PhonePe UPI is currently disabled. Please choose another payment method.</span>
              </div>
            ) : (
              <div className={`p-5 sm:p-6 rounded-2xl border ${
                isDarkMode ? 'bg-[#141414] border-purple-500/25' : 'bg-purple-50/40 border-purple-200'
              } space-y-4`}>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-purple-400 flex items-center space-x-1.5">
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>{phonepeTitle} — {phonepeMerchantName}</span>
                  </span>
                  {isPhonepeBonusEnabled && (
                    <span className="text-[11px] font-bold text-purple-300 bg-purple-500/15 px-2.5 py-0.5 rounded-full border border-purple-500/30">
                      +{phonepeBonusPercent}% Bonus on ₹{phonepeBonusMinAmount}+
                    </span>
                  )}
                </div>

                <div className="flex flex-col items-center justify-center space-y-3 pt-1">
                  <div className="qr-preserve-white p-3 sm:p-3.5 rounded-2xl bg-white shadow-xl border-2 border-purple-500/40 shrink-0 max-w-full">
                    <img
                      src={phonepeQrUrl}
                      alt="PhonePe UPI QR"
                      className="w-[200px] sm:w-[240px] h-auto object-contain rounded-xl mx-auto block"
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                    />
                    <div className="mt-2 text-center flex flex-wrap items-center justify-center gap-1.5">
                      <span className="text-[11px] font-mono font-bold text-gray-800 bg-gray-50 px-2.5 py-0.5 rounded-md border border-gray-300 break-all">
                        UPI: {phonepeVpa}
                      </span>
                    </div>
                  </div>

                  <div className="w-full max-w-sm space-y-2">
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleDownloadQrForUrl(phonepeQrUrl, 'youthsmm-phonepe-qr.png')}
                        disabled={downloadingQr}
                        className="py-3 px-3 rounded-2xl bg-purple-600 hover:bg-purple-500 disabled:opacity-70 text-white font-bold text-xs sm:text-sm shadow-lg transition-all flex items-center justify-center space-x-1.5 active:scale-[0.99] min-h-[46px] cursor-pointer"
                      >
                        {qrSaved ? <Check className="w-4 h-4 shrink-0" /> : <Download className="w-4 h-4 shrink-0" />}
                        <span>{downloadingQr ? 'Saving...' : qrSaved ? 'QR Saved' : 'Save QR'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopy(phonepeVpa, 'phonepe_vpa_copy')}
                        className={`py-3 px-3 rounded-2xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center space-x-1.5 active:scale-[0.99] min-h-[46px] cursor-pointer border ${
                          isDarkMode
                            ? 'bg-[#1A1A1A] hover:bg-[#262626] border-[#333333] text-white'
                            : 'bg-white hover:bg-gray-50 border-gray-300 text-gray-900'
                        }`}
                      >
                        {copiedText === 'phonepe_vpa_copy' ? (
                          <Check className="w-4 h-4 shrink-0 text-emerald-500" />
                        ) : (
                          <Copy className="w-4 h-4 shrink-0" />
                        )}
                        <span>{copiedText === 'phonepe_vpa_copy' ? 'Copied!' : 'Copy UPI ID'}</span>
                      </button>
                    </div>
                    <p className={`text-[11px] text-center leading-snug ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                      Save QR &amp; scan from gallery in PhonePe / GPay / Paytm, or paste UPI ID, then submit your 12-digit UTR below.
                    </p>
                  </div>

                  <form onSubmit={handleVerifyPayment} className="w-full max-w-sm space-y-2.5 pt-1">
                    {errorMsg && (
                      <div className="w-full p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-start space-x-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span className="min-w-0 flex-1 font-semibold leading-relaxed">{errorMsg}</span>
                      </div>
                    )}
                    {pendingMsg && (
                      <div className="w-full p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs flex items-start space-x-2">
                        <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                        <span className="min-w-0 flex-1 font-semibold leading-relaxed">{pendingMsg}</span>
                      </div>
                    )}
                    {successMsg && (
                      <div className="w-full p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-start space-x-2">
                        <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span className="min-w-0 flex-1 font-bold leading-relaxed">{successMsg}</span>
                      </div>
                    )}
                    <input
                      type="number"
                      min="10"
                      step="any"
                      placeholder="Amount paid (₹ min 10)"
                      value={amount}
                      onChange={(e) => {
                        setAmount(e.target.value);
                        setErrorMsg('');
                      }}
                      className={`w-full px-4 py-3 rounded-xl font-mono text-sm font-bold focus:outline-none ${
                        isDarkMode
                          ? 'bg-[#101010] border border-[#2A2A2A] focus:border-purple-500 text-white placeholder-gray-500'
                          : 'bg-white border border-gray-300 focus:border-purple-500 text-gray-900 placeholder-gray-400'
                      }`}
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={12}
                      placeholder="Enter 12-digit UTR"
                      value={utr}
                      onChange={(e) => {
                        setUtr(e.target.value.replace(/\D/g, '').slice(0, 12));
                        setErrorMsg('');
                      }}
                      className={`w-full px-4 py-3 rounded-xl font-mono text-sm font-bold tracking-wider focus:outline-none ${
                        isDarkMode
                          ? 'bg-[#101010] border border-[#2A2A2A] focus:border-purple-500 text-white placeholder-gray-500'
                          : 'bg-white border border-gray-300 focus:border-purple-500 text-gray-900 placeholder-gray-400'
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={submitting || cleanUtrDigits.length !== 12}
                      className="w-full py-3.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white font-black text-xs sm:text-sm uppercase tracking-wider transition-all flex items-center justify-center space-x-2 cursor-pointer"
                    >
                      {submitting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                      <span>{submitting ? 'Verifying UTR...' : 'Verify PhonePe Payment'}</span>
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ======================================================================= */}
        {/* PAYTM QR PAYMENT GATEWAY FLOW (Matches Crypto QR Auto-Verify UX)       */}
        {/* ======================================================================= */}
        {paymentMethod === 'paytm' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {paytmConfig && !paytmConfig.enabled ? (
              <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs flex items-start space-x-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="font-semibold">Paytm Payment is currently disabled by the administrator. Please use BharatPe Instant UPI or Crypto Payment.</span>
              </div>
            ) : paytmConfig && !paytmConfig.configured ? (
              <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs flex items-start space-x-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="font-semibold">Paytm Merchant API credentials (PAYTM_MID / PAYTM_MERCHANT_KEY) are not configured on the server yet. Please contact the administrator to enable live Paytm deposits.</span>
              </div>
            ) : !activePaytmOrder ? (
              <div className="space-y-5">
                <div className="space-y-2">
                  <label className={`block text-xs font-black uppercase tracking-wider ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                    Deposit Amount in INR (Minimum ₹{paytmConfig?.minDepositInr || 10})
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 font-mono font-black text-[#00BAF2] text-2xl pointer-events-none">₹</span>
                    <input
                      type="number"
                      min={paytmConfig?.minDepositInr || 10}
                      step="any"
                      placeholder={`Enter INR amount (e.g. ${Math.max(100, paytmConfig?.minDepositInr || 10)})`}
                      value={paytmAmount}
                      onChange={(e) => {
                        setPaytmAmount(e.target.value);
                        setPaytmError('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCreatePaytmOrder();
                        }
                      }}
                      className={`w-full pl-11 pr-20 py-4 rounded-2xl font-mono font-black text-2xl focus:outline-none transition-all box-border ${
                        isDarkMode
                          ? 'bg-[#141414] border border-[#2A2A2A] focus:border-[#00BAF2] text-white placeholder-gray-600'
                          : 'bg-gray-50 border border-gray-300 focus:border-[#00BAF2] text-gray-900 placeholder-gray-400 shadow-xs'
                      }`}
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 font-mono text-xs font-black text-[#00BAF2] bg-[#00BAF2]/10 px-2.5 py-1 rounded-lg border border-[#00BAF2]/25">
                      INR
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {[50, 100, 200, 500, 1000, 2000].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => {
                        setPaytmAmount(String(q));
                        setPaytmError('');
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-bold font-mono transition-all cursor-pointer ${
                        paytmAmount === String(q)
                          ? 'bg-[#002E6E] text-white ring-2 ring-[#00BAF2]/50 shadow-md'
                          : isDarkMode
                          ? 'bg-[#141414] border border-[#262626] text-gray-300 hover:border-[#00BAF2]'
                          : 'bg-gray-50 border border-gray-200 text-gray-700 hover:border-[#00BAF2]'
                      }`}
                    >
                      +₹{q}
                    </button>
                  ))}
                </div>

                {paytmError && (
                  <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-start space-x-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="font-semibold">{paytmError}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleCreatePaytmOrder}
                  disabled={creatingPaytmOrder || !paytmAmount || parseFloat(paytmAmount) < (paytmConfig?.minDepositInr || 10)}
                  className="w-full py-4 px-5 rounded-2xl font-black text-sm uppercase tracking-wider text-white shadow-xl bg-gradient-to-r from-[#002E6E] to-[#00BAF2] hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center space-x-2 cursor-pointer"
                >
                  {creatingPaytmOrder ? (
                    <>
                      <RefreshCw className="w-5 h-5 animate-spin shrink-0" />
                      <span>Generating Paytm QR...</span>
                    </>
                  ) : (
                    <>
                      <Smartphone className="w-5 h-5 shrink-0" />
                      <span>
                        Generate Paytm QR{' '}
                        {paytmAmount && parseFloat(paytmAmount) >= (paytmConfig?.minDepositInr || 10)
                          ? `(₹${parseFloat(paytmAmount).toFixed(2)})`
                          : ''}
                      </span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </>
                  )}
                </button>
              </div>
            ) : (
              /* LIVE PAYTM QR-ONLY CHECKOUT & AUTO-VERIFICATION DISPLAY */
              <div className="space-y-5 animate-in fade-in duration-200">
                <div className={`p-4 rounded-2xl border flex items-center justify-between flex-wrap gap-3 ${
                  isDarkMode ? 'bg-[#141414] border-[#262626]' : 'bg-gray-50 border-gray-200'
                }`}>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-gray-400">Paytm Order / Transaction ID</div>
                    <div className="flex items-center space-x-2 mt-0.5">
                      <span className="font-mono text-xs sm:text-sm font-black">{activePaytmOrder.orderId}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(activePaytmOrder.orderId, 'paytmOrderId')}
                        className="text-gray-400 hover:text-[#00BAF2] cursor-pointer"
                        title="Copy Order ID"
                      >
                        {copiedText === 'paytmOrderId' ? <Check className="w-3.5 h-3.5 text-[#00BAF2]" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {paytmCountdownLabel && ['pending', 'confirming'].includes(activePaytmOrder.status) && (
                      <span className="px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-mono font-bold flex items-center space-x-1.5">
                        <Timer className="w-3.5 h-3.5" />
                        <span>Expires in {paytmCountdownLabel}</span>
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setActivePaytmOrder(null);
                        setPaytmError('');
                        setPaytmSuccess('');
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        isDarkMode ? 'bg-[#1E1E1E] border-[#333] text-gray-300 hover:text-white' : 'bg-white border-gray-300 text-gray-700'
                      }`}
                    >
                      New Deposit
                    </button>
                  </div>
                </div>

                {paytmSuccess && (
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-start space-x-2.5">
                    <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="font-bold">{paytmSuccess}</span>
                  </div>
                )}

                {paytmError && (
                  <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-start space-x-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="font-semibold">{paytmError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                  {/* ONLY QR Code Display */}
                  {activePaytmOrder.qrCodeData && (
                    <div className={`md:col-span-5 p-4 rounded-2xl border flex flex-col items-center text-center space-y-3 ${
                      isDarkMode ? 'bg-[#141414] border-[#262626]' : 'bg-gray-50 border-gray-200'
                    }`}>
                      <div className="qr-preserve-white bg-white p-3 rounded-2xl shadow-md border border-[#00BAF2]/30">
                        <img
                          src={activePaytmOrder.qrCodeData}
                          alt={`Paytm QR Code for ₹${Number(activePaytmOrder.amount).toFixed(2)}`}
                          className="w-48 h-48 object-contain"
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <p className="text-[11px] text-gray-400">
                        Scan QR with Paytm or any UPI app to pay ₹{Number(activePaytmOrder.amount).toFixed(2)}
                      </p>
                    </div>
                  )}

                  {/* Order & Auto-Verification Details */}
                  <div className={`${activePaytmOrder.qrCodeData ? 'md:col-span-7' : 'md:col-span-12'} space-y-3.5`}>
                    <div className={`p-4 rounded-2xl border space-y-3 ${
                      isDarkMode ? 'bg-[#141414] border-[#262626]' : 'bg-gray-50 border-gray-200'
                    }`}>
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div>
                          <div className="text-[10px] uppercase font-bold text-gray-400">Pay Exact INR Amount</div>
                          <div className="text-2xl font-black font-mono text-[#00BAF2] mt-0.5">
                            ₹{Number(activePaytmOrder.amount).toFixed(2)}
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-[10px] uppercase font-bold text-gray-400">Payment Mode</div>
                          <div className="text-xs font-black font-mono text-[#00BAF2]">PAYTM QR</div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-2 border-t border-white/5">
                        <span className="text-gray-400 font-semibold">Verification Status:</span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase ${
                          activePaytmOrder.status === 'completed'
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : activePaytmOrder.status === 'confirming'
                            ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                            : activePaytmOrder.status === 'pending'
                            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                            : 'bg-red-500/15 text-red-400 border border-red-500/30'
                        }`}>
                          {activePaytmOrder.status}
                        </span>
                      </div>

                      {(activePaytmOrder.paytmTxnId || activePaytmOrder.bankTxnId) && (
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-gray-400 font-semibold">Paytm TXNID:</span>
                          <span className="font-mono text-xs font-bold text-emerald-400">
                            {activePaytmOrder.paytmTxnId || activePaytmOrder.bankTxnId}
                          </span>
                        </div>
                      )}
                    </div>

                    {['pending', 'confirming'].includes(activePaytmOrder.status) && (
                      <div className={`p-3.5 rounded-2xl border text-[11px] leading-relaxed flex items-start space-x-2.5 ${
                        isDarkMode ? 'bg-[#00BAF2]/5 border-[#00BAF2]/20 text-gray-300' : 'bg-sky-50 border-sky-200 text-sky-900'
                      }`}>
                        <ShieldCheck className="w-4 h-4 text-[#00BAF2] shrink-0 mt-0.5" />
                        <span>
                          Auto-verification active — scan &amp; pay the QR code. Once Paytm receives and verifies the payment, your wallet balance updates automatically.
                        </span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => checkActivePaytmStatus(activePaytmOrder.orderId, false)}
                      disabled={pollingPaytmStatus}
                      className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50 shadow-lg"
                    >
                      <RefreshCw className={`w-4 h-4 ${pollingPaytmStatus ? 'animate-spin' : ''}`} />
                      <span>{pollingPaytmStatus ? 'Verifying with Paytm...' : 'Check Payment Status'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ======================================================================= */}
        {/* CRYPTO PAYMENT GATEWAY FLOW                                             */}
        {/* ======================================================================= */}
        {paymentMethod === 'crypto' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {cryptoConfig && !cryptoConfig.enabled ? (
              <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs flex items-start space-x-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="font-semibold">Crypto Payment is currently disabled by the administrator. Please use BharatPe Instant UPI or check back shortly.</span>
              </div>
            ) : cryptoConfig && !cryptoConfig.configured ? (
              <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs flex items-start space-x-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="font-semibold">Crypto Merchant API credentials are not configured on the server yet. Please contact the administrator to enable live USDT deposits.</span>
              </div>
            ) : !activeCryptoInvoice ? (
              <div className="space-y-5">
                <div className="space-y-2">
                  <label className={`block text-xs font-black uppercase tracking-wider ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                    Deposit Amount in USDT (Minimum {cryptoConfig?.minDepositUsdt || 1} USDT)
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 font-mono font-black text-emerald-400 text-xl pointer-events-none">$</span>
                    <input
                      type="number"
                      min={cryptoConfig?.minDepositUsdt || 1}
                      step="any"
                      placeholder={`Enter USDT amount (e.g. ${Math.max(10, cryptoConfig?.minDepositUsdt || 1)})`}
                      value={cryptoAmount}
                      onChange={(e) => {
                        setCryptoAmount(e.target.value);
                        setCryptoError('');
                      }}
                      className={`w-full pl-10 pr-24 py-4 rounded-2xl font-mono font-black text-2xl focus:outline-none transition-all box-border ${
                        isDarkMode
                          ? 'bg-[#141414] border border-[#2A2A2A] focus:border-emerald-500 text-white placeholder-gray-600'
                          : 'bg-gray-50 border border-gray-300 focus:border-emerald-500 text-gray-900 placeholder-gray-400 shadow-xs'
                      }`}
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 font-mono text-xs font-black text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20">
                      USDT
                    </span>
                  </div>
                </div>

                {/* Quick USDT Amount Shortcuts */}
                <div className="flex flex-wrap gap-2">
                  {[5, 10, 25, 50, 100].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => {
                        setCryptoAmount(String(q));
                        setCryptoError('');
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-bold font-mono transition-all cursor-pointer ${
                        cryptoAmount === String(q)
                          ? 'bg-emerald-600 text-white shadow-md'
                          : isDarkMode
                          ? 'bg-[#141414] border border-[#262626] text-gray-300 hover:border-emerald-500'
                          : 'bg-gray-50 border border-gray-200 text-gray-700 hover:border-emerald-500'
                      }`}
                    >
                      +{q} USDT
                    </button>
                  ))}
                </div>

                {/* Network Selection */}
                <div className="space-y-2">
                  <label className={`block text-xs font-black uppercase tracking-wider ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                    Select USDT Network
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(cryptoConfig?.networks || [
                      { id: 'TRC20', label: 'USDT (TRC20 — TRON)', currency: 'USDT', network: 'TRC20' },
                      { id: 'BEP20', label: 'USDT (BEP20 — BSC Smart Chain)', currency: 'USDT', network: 'BEP20' },
                    ]).map((net) => (
                      <button
                        key={net.id}
                        type="button"
                        onClick={() => setSelectedCryptoNetwork(net.id)}
                        className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                          selectedCryptoNetwork === net.id
                            ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400'
                            : isDarkMode
                            ? 'bg-[#141414] border-[#262626] text-gray-300 hover:border-white/20'
                            : 'bg-gray-50 border-gray-200 text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-black">{net.label}</div>
                          <div className="text-[10px] opacity-75 font-mono">Tether (USDT)</div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black font-mono ${
                          selectedCryptoNetwork === net.id ? 'bg-emerald-500 text-white' : 'bg-white/10 text-gray-400'
                        }`}>
                          {net.network}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {cryptoError && (
                  <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-start space-x-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="font-semibold">{cryptoError}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleCreateCryptoInvoice}
                  disabled={creatingCryptoInvoice || !cryptoAmount || parseFloat(cryptoAmount) < (cryptoConfig?.minDepositUsdt || 1)}
                  className="w-full py-4 px-5 rounded-2xl font-black text-sm uppercase tracking-wider text-white shadow-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center space-x-2 cursor-pointer"
                >
                  {creatingCryptoInvoice ? (
                    <>
                      <RefreshCw className="w-5 h-5 animate-spin shrink-0" />
                      <span>Creating Official Payment Invoice...</span>
                    </>
                  ) : (
                    <>
                      <Coins className="w-5 h-5 shrink-0" />
                      <span>Generate USDT Invoice {cryptoAmount && parseFloat(cryptoAmount) >= (cryptoConfig?.minDepositUsdt || 1) ? `(${parseFloat(cryptoAmount).toFixed(2)} USDT)` : ''}</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </>
                  )}
                </button>
              </div>
            ) : (
              /* LIVE CRYPTO INVOICE DISPLAY */
              <div className="space-y-5 animate-in fade-in duration-200">
                <div className={`p-4 rounded-2xl border flex items-center justify-between flex-wrap gap-3 ${
                  isDarkMode ? 'bg-[#141414] border-[#262626]' : 'bg-gray-50 border-gray-200'
                }`}>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-gray-400">Invoice / Transaction ID</div>
                    <div className="flex items-center space-x-2 mt-0.5">
                      <span className="font-mono text-xs sm:text-sm font-black">{activeCryptoInvoice.orderId}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(activeCryptoInvoice.orderId, 'orderId')}
                        className="text-gray-400 hover:text-emerald-400 cursor-pointer"
                        title="Copy Order ID"
                      >
                        {copiedText === 'orderId' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {countdownLabel && ['pending', 'confirming'].includes(activeCryptoInvoice.status) && (
                      <span className="px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-mono font-bold flex items-center space-x-1.5">
                        <Timer className="w-3.5 h-3.5" />
                        <span>Expires in {countdownLabel}</span>
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCryptoInvoice(null);
                        setCryptoError('');
                        setCryptoSuccess('');
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        isDarkMode ? 'bg-[#1E1E1E] border-[#333] text-gray-300 hover:text-white' : 'bg-white border-gray-300 text-gray-700'
                      }`}
                    >
                      New Deposit
                    </button>
                  </div>
                </div>

                {cryptoSuccess && (
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-start space-x-2.5">
                    <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="font-bold">{cryptoSuccess}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                  {/* Real Provider QR Code */}
                  {activeCryptoInvoice.qrCodeData && (
                    <div className={`md:col-span-5 p-4 rounded-2xl border flex flex-col items-center text-center space-y-3 ${
                      isDarkMode ? 'bg-[#141414] border-[#262626]' : 'bg-gray-50 border-gray-200'
                    }`}>
                      <div className="qr-preserve-white bg-white p-3 rounded-2xl shadow-md">
                        <img
                          src={activeCryptoInvoice.qrCodeData}
                          alt={`${activeCryptoInvoice.cryptoCurrency} ${activeCryptoInvoice.network} Payment QR`}
                          className="w-44 h-44 object-contain"
                          loading="lazy"
                          decoding="async"
                        />
                      </div>
                      <p className="text-[11px] text-gray-400">
                        Scan with any {activeCryptoInvoice.network} wallet to pay exact amount
                      </p>
                    </div>
                  )}

                  {/* Invoice Payment Details */}
                  <div className={`${activeCryptoInvoice.qrCodeData ? 'md:col-span-7' : 'md:col-span-12'} space-y-3.5`}>
                    <div className={`p-4 rounded-2xl border space-y-3 ${
                      isDarkMode ? 'bg-[#141414] border-[#262626]' : 'bg-gray-50 border-gray-200'
                    }`}>
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div>
                          <div className="text-[10px] uppercase font-bold text-gray-400">Send Exact USDT Amount</div>
                          <div className="text-xl font-black font-mono text-emerald-400 flex items-center space-x-2 mt-0.5">
                            <span>{activeCryptoInvoice.cryptoAmount ?? activeCryptoInvoice.usdAmount} {activeCryptoInvoice.cryptoCurrency}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(String(activeCryptoInvoice.cryptoAmount ?? activeCryptoInvoice.usdAmount), 'cryptoAmt')}
                              className="text-gray-400 hover:text-emerald-400 cursor-pointer"
                            >
                              {copiedText === 'cryptoAmt' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-[10px] uppercase font-bold text-gray-400">Invoice Value</div>
                          <div className="text-base font-black font-mono">${Number(activeCryptoInvoice.usdAmount).toFixed(2)} USDT</div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-2 border-t border-white/5">
                        <span className="text-gray-400 font-semibold">Network:</span>
                        <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-400 font-mono font-black border border-emerald-500/30">
                          {activeCryptoInvoice.cryptoCurrency} • {activeCryptoInvoice.network}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-gray-400 font-semibold">Verification Status:</span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase ${
                          activeCryptoInvoice.status === 'completed'
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : activeCryptoInvoice.status === 'confirming'
                            ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                            : activeCryptoInvoice.status === 'pending'
                            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                            : 'bg-red-500/15 text-red-400 border border-red-500/30'
                        }`}>
                          {activeCryptoInvoice.status}
                        </span>
                      </div>
                    </div>

                    {activeCryptoInvoice.payAddress && (
                      <div className={`p-4 rounded-2xl border space-y-2 ${
                        isDarkMode ? 'bg-[#141414] border-[#262626]' : 'bg-gray-50 border-gray-200'
                      }`}>
                        <div className="text-[10px] uppercase font-bold text-gray-400">
                          Official {activeCryptoInvoice.network} Deposit Address
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <code className="text-xs font-mono font-bold break-all text-emerald-400">
                            {activeCryptoInvoice.payAddress}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopy(activeCryptoInvoice.payAddress!, 'payAddress')}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shrink-0 flex items-center space-x-1 cursor-pointer"
                          >
                            {copiedText === 'payAddress' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedText === 'payAddress' ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() => checkActiveCryptoStatus(activeCryptoInvoice.orderId, false)}
                        disabled={pollingCryptoStatus}
                        className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className={`w-4 h-4 ${pollingCryptoStatus ? 'animate-spin' : ''}`} />
                        <span>{pollingCryptoStatus ? 'Checking Blockchain...' : 'Check Payment Status'}</span>
                      </button>

                      {activeCryptoInvoice.paymentUrl && (
                        <a
                          href={activeCryptoInvoice.paymentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className={`py-3 px-4 rounded-xl border text-xs font-bold flex items-center space-x-1.5 ${
                            isDarkMode ? 'bg-[#141414] border-[#292929] text-gray-200 hover:border-emerald-500' : 'bg-white border-gray-300 text-gray-800'
                          }`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Provider Page</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ======================================================================= */}
        {/* STAGE 1: ENTER AMOUNT (BEFORE QR IS GENERATED)                          */}
        {/* ======================================================================= */}
        {paymentMethod === 'bharatpe' && !isBharatpeEnabled && (
          <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs flex items-start space-x-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>BharatPe UPI is currently disabled. Please choose another payment method.</span>
          </div>
        )}
        {paymentMethod === 'bharatpe' && isBharatpeEnabled && (!isQrGenerated ? (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="space-y-2">
              <label className={`block text-xs font-black uppercase tracking-wider ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                Enter Deposit Amount (Minimum ₹10)
              </label>
              
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-mono font-black text-gray-400 text-2xl pointer-events-none">
                  ₹
                </span>
                <input
                  type="number"
                  min="10"
                  step="any"
                  autoFocus
                  placeholder="Enter amount (e.g. 100)"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setErrorMsg('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleGenerateQr();
                    }
                  }}
                  className={`w-full pl-11 pr-4 py-4 rounded-2xl font-mono font-black text-2xl focus:outline-none transition-all box-border ${
                    isDarkMode
                      ? 'bg-[#141414] border border-[#2A2A2A] focus:border-[#FF3030] text-white placeholder-gray-600'
                      : 'bg-gray-50 border border-gray-300 focus:border-[#FF3030] text-gray-900 placeholder-gray-400 shadow-xs'
                  }`}
                />
              </div>
            </div>

            {/* Quick Amount Shortcuts */}
            <div className="space-y-1.5">
              <span className={`text-[11px] font-bold ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                Quick Amount Shortcuts:
              </span>
              <div className="flex flex-wrap gap-2">
                {quickAmounts.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => {
                      setAmount(q.toString());
                      setErrorMsg('');
                    }}
                    className={`px-4 py-2.5 min-h-[44px] min-w-[70px] flex items-center justify-center rounded-xl text-xs sm:text-sm font-bold font-mono transition-all cursor-pointer ${
                      amount === q.toString()
                        ? 'bg-[#FF3030] text-white shadow-md shadow-red-950/40 ring-2 ring-[#FF3030]/40'
                        : isDarkMode
                        ? 'bg-[#141414] border border-[#262626] text-gray-300 hover:border-[#FF3030] hover:text-white'
                        : 'bg-gray-50 border border-gray-200 text-gray-700 hover:border-[#FF3030] shadow-xs'
                    }`}
                  >
                    +₹{q}
                  </button>
                ))}
              </div>
            </div>

            {/* Error Message if any */}
            {errorMsg && (
              <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-start space-x-2.5 animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="min-w-0 flex-1 font-semibold leading-relaxed">{errorMsg}</span>
              </div>
            )}

            {/* Generate QR Button */}
            <button
              type="button"
              onClick={() => handleGenerateQr()}
              disabled={generatingQr || !amount || parseFloat(amount) < 10}
              className="w-full py-4 px-5 rounded-2xl font-black text-sm uppercase tracking-wider text-white shadow-xl shadow-red-950/50 bg-[#FF3030] hover:bg-[#E02424] disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center space-x-2 cursor-pointer hover:scale-[1.01] active:scale-98"
            >
              {generatingQr ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin shrink-0" />
                  <span>Generating QR Code...</span>
                </>
              ) : (
                <>
                  <CreditCard className="w-5 h-5 shrink-0" />
                  <span>Generate QR Code {amount && parseFloat(amount) >= 10 ? `(₹${parseFloat(amount).toFixed(2)})` : ''}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </>
              )}
            </button>
          </div>
        ) : (
          /* ======================================================================= */
          /* STAGE 2: AMOUNT DALNE KE BAAD -> QR CODE AAYE + USI MEI NICHE UTR AAYE  */
          /* ======================================================================= */
          <div className="space-y-6 animate-in fade-in zoom-in-95 duration-200">
            
            {/* Amount Summary Header with Change Amount Button */}
            <div className={`p-4 rounded-2xl border flex items-center justify-between flex-wrap gap-3 ${
              isDarkMode ? 'bg-[#141414] border-[#282828]' : 'bg-gray-50 border-gray-200'
            }`}>
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                    Deposit Amount
                  </div>
                  <div className="font-mono font-black text-2xl text-emerald-400">
                    ₹{lockedAmount?.toFixed(2)}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResetQr}
                className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer ${
                  isDarkMode
                    ? 'bg-[#1C1C1C] border-[#292929] text-gray-300 hover:text-white hover:border-[#FF3030]'
                    : 'bg-white border-gray-300 text-gray-700 hover:text-gray-900 hover:border-[#FF3030] shadow-xs'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5 text-[#FF3030]" />
                <span>Change Amount</span>
              </button>
            </div>

            {/* PART 1: QR CODE DISPLAY */}
            <div className={`p-5 sm:p-6 rounded-2xl border ${
              isDarkMode ? 'bg-[#141414] border-[#282828]' : 'bg-teal-50/40 border-teal-200'
            } space-y-4`}>
              
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-[#FF4D4D] flex items-center space-x-1.5">
                  <Zap className="w-3.5 h-3.5" />
                  <span>Scan QR & Pay Exactly ₹{lockedAmount?.toFixed(2)}</span>
                </span>
                <span className="text-[11px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                  All UPI Apps Accepted
                </span>
              </div>

              {/* QR Mode Switcher */}
              <div className="flex justify-center">
                <div className={`p-1 rounded-xl border flex flex-wrap items-center justify-center gap-1 ${
                  isDarkMode ? 'bg-[#1C1C1C] border-[#2A2A2A]' : 'bg-white border-gray-200'
                }`}>
                  <button
                    type="button"
                    onClick={() => setQrType('bharatpe')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      qrType === 'bharatpe'
                        ? 'bg-[#FF3030] text-white shadow-xs'
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    BharatPe Official QR
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrType('dynamic')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      qrType === 'dynamic'
                        ? 'bg-[#FF3030] text-white shadow-xs'
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    Dynamic UPI QR (₹{lockedAmount?.toFixed(0)})
                  </button>
                </div>
              </div>

              {/* QR Image Box */}
              <div className="flex flex-col items-center justify-center space-y-3 pt-2">
                <div className="qr-preserve-white p-3 sm:p-3.5 rounded-2xl bg-white shadow-xl border-2 border-[#FF3030]/40 shrink-0 max-w-full group">
                  <img
                    src={qrType === 'bharatpe' ? officialBharatPeQrUrl : dynamicQrUrl}
                    alt={`BharatPe UPI QR for ₹${lockedAmount}`}
                    className="w-[200px] sm:w-[260px] h-auto object-contain rounded-xl mx-auto block"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                  />
                  <div className="mt-2 text-center flex flex-col items-center gap-1.5 max-w-full">
                    <span className="text-[11px] font-bold font-mono text-gray-700 bg-gray-100 px-3 py-0.5 rounded-full border border-gray-300">
                      Amount: ₹{lockedAmount?.toFixed(2)}
                    </span>
                    <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5 max-w-full">
                      <span className="text-[11px] font-mono font-bold text-gray-800 bg-gray-50 px-2.5 py-0.5 rounded-md border border-gray-300 break-all text-center">
                        UPI: {bharatpeVpa}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(bharatpeVpa, 'vpa_copy')}
                        className="px-2 py-0.5 rounded-md bg-[#FF3030] text-white text-[10px] font-bold hover:bg-[#E02424] transition-colors flex items-center space-x-1 cursor-pointer shrink-0"
                      >
                        {copiedText === 'vpa_copy' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedText === 'vpa_copy' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="text-center space-y-1">
                  <p className="text-xs font-bold text-[#FF4D4D]">
                    Scan with Google Pay, PhonePe, Paytm, BHIM, or any UPI app
                  </p>
                </div>

                {/* Reliable Mobile Payment Actions (Above UTR Box) — avoids NPCI/PhonePe security decline on unsigned upi:// links */}
                <div className="w-full max-w-sm space-y-2">
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleDownloadQr}
                      disabled={downloadingQr}
                      className="py-3 px-3 rounded-2xl bg-[#FF3030] hover:bg-[#E02424] disabled:opacity-70 text-white font-bold text-xs sm:text-sm shadow-lg shadow-red-950/40 transition-all flex items-center justify-center space-x-1.5 active:scale-[0.99] min-h-[46px] cursor-pointer"
                    >
                      {qrSaved ? (
                        <Check className="w-4 h-4 shrink-0" />
                      ) : (
                        <Download className="w-4 h-4 shrink-0" />
                      )}
                      <span>
                        {downloadingQr ? 'Saving...' : qrSaved ? 'QR Saved' : 'Save QR'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopy(cleanBharatpeVpa, 'vpa_btn_copy')}
                      className={`py-3 px-3 rounded-2xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center space-x-1.5 active:scale-[0.99] min-h-[46px] cursor-pointer border ${
                        isDarkMode
                          ? 'bg-[#1A1A1A] hover:bg-[#262626] border-[#333333] text-white'
                          : 'bg-white hover:bg-gray-50 border-gray-300 text-gray-900'
                      }`}
                    >
                      {copiedText === 'vpa_btn_copy' ? (
                        <Check className="w-4 h-4 shrink-0 text-emerald-500" />
                      ) : (
                        <Copy className="w-4 h-4 shrink-0" />
                      )}
                      <span>{copiedText === 'vpa_btn_copy' ? 'Copied!' : 'Copy UPI ID'}</span>
                    </button>
                  </div>
                  <p className={`text-[11px] text-center leading-snug ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                    Save QR &amp; scan from gallery in PhonePe / GPay / Paytm, or paste UPI ID to pay ₹{activeAmountVal.toFixed(2)}.
                  </p>
                </div>

                {/* UTR Input Box & Verification - In exact position where UPI ID/VPA card was */}
                <form onSubmit={handleVerifyPayment} className="w-full max-w-sm space-y-2.5 pt-1">
                  {/* Status Messages inside payment card */}
                  {errorMsg && (
                    <div className="w-full p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-start space-x-2 animate-in fade-in text-left">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span className="min-w-0 flex-1 font-semibold leading-relaxed">{errorMsg}</span>
                    </div>
                  )}

                  {pendingMsg && (
                    <div className="w-full p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs flex items-start space-x-2 animate-in fade-in text-left">
                      <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                      <span className="min-w-0 flex-1 font-semibold leading-relaxed">{pendingMsg}</span>
                    </div>
                  )}

                  {successMsg && (
                    <div className="w-full p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-start space-x-2 animate-in fade-in text-left">
                      <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span className="min-w-0 flex-1 font-bold leading-relaxed">{successMsg}</span>
                    </div>
                  )}

                  {/* Enter 12-digit UTR (with 0/12 counter) */}
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={12}
                      placeholder="Enter 12-digit UTR"
                      value={utr}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '').slice(0, 12);
                        setUtr(val);
                        setErrorMsg('');
                      }}
                      className={`w-full pl-4 pr-16 py-3 rounded-xl font-mono text-sm sm:text-base font-bold tracking-wider focus:outline-none transition-all ${
                        isDarkMode
                          ? 'bg-[#101010] border border-[#2A2A2A] focus:border-[#FF3030] text-white placeholder-gray-500'
                          : 'bg-white border border-gray-300 focus:border-[#FF3030] text-gray-900 placeholder-gray-400 shadow-xs'
                      }`}
                    />
                    <span className={`absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-bold pointer-events-none select-none ${
                      cleanUtrDigits.length === 12
                        ? 'text-emerald-400'
                        : 'text-gray-400'
                    }`}>
                      {cleanUtrDigits.length}/12
                    </span>
                  </div>

                  {/* Verify UTR & Add ₹XX.XX to Wallet */}
                  <button
                    type="submit"
                    disabled={submitting || cleanUtrDigits.length !== 12}
                    className="w-full py-3.5 px-4 rounded-xl font-black text-xs sm:text-sm uppercase tracking-wider text-white shadow-lg shadow-red-950/50 bg-[#FF3030] hover:bg-[#E02424] disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center space-x-2 cursor-pointer hover:scale-[1.01] active:scale-98"
                  >
                    {submitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                        <span>Verifying with BharatPe & Adding Funds...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-4 h-4 shrink-0" />
                        <span>Verify UTR & Add ₹{lockedAmount?.toFixed(2)} to Wallet</span>
                      </>
                    )}
                  </button>

                  {/* Receipt Helper Guidance */}
                  <div className="flex items-center justify-center flex-wrap gap-1.5 text-[10.5px] text-gray-400 pt-0.5">
                    <span className="font-semibold text-gray-400">Where to find UTR:</span>
                    <span className="px-1.5 py-0.5 rounded bg-white/5 text-gray-300 font-medium">GPay: UPI txn ID</span>
                    <span className="px-1.5 py-0.5 rounded bg-white/5 text-gray-300 font-medium">PhonePe: UTR</span>
                    <span className="px-1.5 py-0.5 rounded bg-white/5 text-gray-300 font-medium">Paytm: UPI Ref</span>
                  </div>
                </form>
              </div>

            </div>

          </div>
        ))}

      </div>

      {/* ========================================================================= */}
      {/* PAYTM PAYMENT ORDERS & VERIFICATION HISTORY                               */}
      {/* ========================================================================= */}
      {(paymentMethod === 'paytm' || paytmTransactions.length > 0) && (
        <div className={`${isDarkMode ? 'bg-[#1C1C1C] border-[#292929] text-white shadow-xl shadow-black/40' : 'bg-white border-gray-200'} rounded-3xl p-5 sm:p-7 border space-y-4 w-full min-w-0`}>
          <div className="flex justify-between items-center flex-wrap gap-2">
            <div className="min-w-0 flex-1">
              <h3 className={`text-base font-black ${isDarkMode ? 'text-white' : 'text-gray-900'} truncate`}>
                Paytm Payment History
              </h3>
              <p className={`text-xs ${isDarkMode ? 'text-gray-400' : 'text-gray-500'} truncate`}>
                Paytm gateway orders, TXNIDs, and automatic webhook verification statuses
              </p>
            </div>
            <button
              type="button"
              onClick={fetchPaytmTransactions}
              className={`p-2.5 rounded-xl border transition-all cursor-pointer shrink-0 ${
                isDarkMode ? 'bg-[#141414] border-[#282828] text-gray-300 hover:bg-[#202020]' : 'bg-gray-100 border-gray-200 text-gray-700 hover:bg-gray-200'
              }`}
              title="Refresh Paytm History"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-x-auto w-full max-w-full touch-scroll-x rounded-xl">
            <table className="w-full min-w-[600px] text-left border-collapse">
              <thead>
                <tr className={`border-b text-[11px] font-black uppercase tracking-wider ${
                  isDarkMode ? 'border-[#282828] text-gray-400 bg-[#141414]' : 'border-gray-200 text-gray-600 bg-gray-50'
                }`}>
                  <th className="px-4 py-3 rounded-l-xl">Order ID</th>
                  <th className="px-4 py-3">Paytm TXNID / Mode</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right rounded-r-xl">Details</th>
                </tr>
              </thead>
              <tbody className={`divide-y text-xs font-semibold ${isDarkMode ? 'divide-[#262626]' : 'divide-gray-100'}`}>
                {paytmTransactions.length > 0 ? (
                  paytmTransactions.map((tx) => (
                    <tr key={tx.id} className={isDarkMode ? 'hover:bg-[#222222]' : 'hover:bg-gray-50'}>
                      <td className="px-4 py-3.5 font-mono text-[11px] font-bold">{tx.orderId}</td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-gray-400">
                        <div className="text-[#00BAF2] font-bold">{tx.paytmTxnId || tx.bankTxnId || '-'}</div>
                        <div className="text-[10px] text-gray-500">{tx.paymentMode || 'PAYTM'}</div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-black text-emerald-400">
                        +₹{Number(tx.amount).toFixed(2)}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase inline-flex items-center space-x-1 ${
                          tx.status === 'completed'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : tx.status === 'confirming'
                            ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                            : tx.status === 'pending'
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : 'bg-red-500/10 text-red-400 border border-red-500/20'
                        }`}>
                          <span>{tx.status}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {['pending', 'confirming'].includes(tx.status) ? (
                          <button
                            type="button"
                            onClick={() => {
                              setPaymentMethod('paytm');
                              setActivePaytmOrder(tx);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#00BAF2]/15 text-[#00BAF2] hover:bg-[#00BAF2]/25 text-[11px] font-bold cursor-pointer"
                          >
                            View Order
                          </button>
                        ) : (
                          <span className="font-mono text-[11px] text-gray-500">
                            {new Date(tx.createdAt).toLocaleDateString()} {new Date(tx.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="text-center py-8 text-gray-500 text-xs">
                      No Paytm payment orders created yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* CRYPTO PAYMENT INVOICES & VERIFICATION HISTORY                            */}
      {/* ========================================================================= */}
      {(paymentMethod === 'crypto' || cryptoTransactions.length > 0) && (
        <div className={`${isDarkMode ? 'bg-[#1C1C1C] border-[#292929] text-white shadow-xl shadow-black/40' : 'bg-white border-gray-200'} rounded-3xl p-5 sm:p-7 border space-y-4 w-full min-w-0`}>
          <div className="flex justify-between items-center flex-wrap gap-2">
            <div className="min-w-0 flex-1">
              <h3 className={`text-base font-black ${isDarkMode ? 'text-white' : 'text-gray-900'} truncate`}>
                Crypto Payment History
              </h3>
              <p className={`text-xs ${isDarkMode ? 'text-gray-400' : 'text-gray-500'} truncate`}>
                Invoices, blockchain networks, and automatic webhook verification statuses
              </p>
            </div>
            <button
              type="button"
              onClick={fetchCryptoTransactions}
              className={`p-2.5 rounded-xl border transition-all cursor-pointer shrink-0 ${
                isDarkMode ? 'bg-[#141414] border-[#282828] text-gray-300 hover:bg-[#202020]' : 'bg-gray-100 border-gray-200 text-gray-700 hover:bg-gray-200'
              }`}
              title="Refresh Crypto History"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-x-auto w-full max-w-full touch-scroll-x rounded-xl">
            <table className="w-full min-w-[640px] text-left border-collapse">
              <thead>
                <tr className={`border-b text-[11px] font-black uppercase tracking-wider ${
                  isDarkMode ? 'border-[#282828] text-gray-400 bg-[#141414]' : 'border-gray-200 text-gray-600 bg-gray-50'
                }`}>
                  <th className="px-4 py-3 rounded-l-xl">Transaction ID</th>
                  <th className="px-4 py-3">Crypto & Network</th>
                  <th className="px-4 py-3">Address / TxHash</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right rounded-r-xl">Details</th>
                </tr>
              </thead>
              <tbody className={`divide-y text-xs font-semibold ${isDarkMode ? 'divide-[#262626]' : 'divide-gray-100'}`}>
                {cryptoTransactions.length > 0 ? (
                  cryptoTransactions.map((tx) => (
                    <tr key={tx.id} className={isDarkMode ? 'hover:bg-[#222222]' : 'hover:bg-gray-50'}>
                      <td className="px-4 py-3.5 font-mono text-[11px] font-bold">{tx.orderId}</td>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-emerald-400">{tx.cryptoAmount ?? tx.usdAmount} {tx.cryptoCurrency}</div>
                        <div className="text-[10px] text-gray-400 font-mono">{tx.network} • {tx.provider.toUpperCase()}</div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-gray-400 max-w-[190px] truncate" title={tx.txHash || tx.payAddress || ''}>
                        {tx.txHash ? `Tx: ${tx.txHash}` : tx.payAddress || '-'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-black text-emerald-400">
                        +{Number(tx.cryptoAmount ?? tx.usdAmount).toFixed(2)} {tx.cryptoCurrency}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase inline-flex items-center space-x-1 ${
                          tx.status === 'completed'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : tx.status === 'confirming'
                            ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                            : tx.status === 'pending'
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : 'bg-red-500/10 text-red-400 border border-red-500/20'
                        }`}>
                          <span>{tx.status}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {['pending', 'confirming'].includes(tx.status) ? (
                          <button
                            type="button"
                            onClick={() => {
                              setPaymentMethod('crypto');
                              setActiveCryptoInvoice(tx);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 text-[11px] font-bold cursor-pointer"
                          >
                            View Invoice
                          </button>
                        ) : (
                          <span className="font-mono text-[11px] text-gray-500">
                            {new Date(tx.createdAt).toLocaleDateString()} {new Date(tx.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-gray-500 text-xs">
                      No crypto payment invoices created yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* RECENT DEPOSITS & VERIFICATION STATUS LEDGER                              */}
      {/* ========================================================================= */}
      <div className={`${isDarkMode ? 'bg-[#1C1C1C] border-[#292929] text-white shadow-xl shadow-black/40' : 'bg-white border-gray-200'} rounded-3xl p-5 sm:p-7 border space-y-4 w-full min-w-0`}>
        <div className="flex justify-between items-center flex-wrap gap-2">
          <div className="min-w-0 flex-1">
            <h3 className={`text-base font-black ${isDarkMode ? 'text-white' : 'text-gray-900'} truncate`}>
              Your Deposit History
            </h3>
            <p className={`text-xs ${isDarkMode ? 'text-gray-400' : 'text-gray-500'} truncate`}>
              Real-time records of your UPI deposits and wallet credits
            </p>
          </div>
          <button
            onClick={fetchPayments}
            className={`p-2.5 rounded-xl border transition-all cursor-pointer shrink-0 ${
              isDarkMode ? 'bg-[#141414] border-[#282828] text-gray-300 hover:bg-[#202020]' : 'bg-gray-100 border-gray-200 text-gray-700 hover:bg-gray-200'
            }`}
            title="Refresh History"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-x-auto w-full max-w-full touch-scroll-x rounded-xl">
          <table className="w-full min-w-[520px] text-left border-collapse">
            <thead>
              <tr className={`border-b text-[11px] font-black uppercase tracking-wider ${
                isDarkMode ? 'border-[#282828] text-gray-400 bg-[#141414]' : 'border-gray-200 text-gray-600 bg-gray-50'
              }`}>
                <th className="px-4 py-3 rounded-l-xl">ID</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">12-Digit UTR</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right rounded-r-xl">Date & Time</th>
              </tr>
            </thead>
            <tbody className={`divide-y text-xs font-semibold ${isDarkMode ? 'divide-[#262626]' : 'divide-gray-100'}`}>
              {payments.length > 0 ? (
                payments.map((p) => (
                  <tr key={p.id} className={isDarkMode ? 'hover:bg-[#222222]' : 'hover:bg-gray-50'}>
                    <td className="px-4 py-3.5 font-mono text-gray-500">#{p.id}</td>
                    <td className={`px-4 py-3.5 font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{p.paymentMethod || p.method || 'BharatPe UPI QR'}</td>
                    <td className="px-4 py-3.5 font-mono font-bold text-[#FF4D4D]">{p.transactionId || '-'}</td>
                    <td className="px-4 py-3.5 text-right font-mono font-black text-emerald-400">+{formatAmount(p.amount)}</td>
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`px-3 py-1 rounded-full text-[10px] font-black uppercase inline-flex items-center space-x-1 ${
                          p.status === 'completed'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : p.status === 'pending'
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : 'bg-red-500/10 text-red-400 border border-red-500/20'
                        }`}
                      >
                        {p.status === 'completed' && <CheckCircle className="w-3 h-3" />}
                        {p.status === 'pending' && <Clock className="w-3 h-3" />}
                        {p.status === 'failed' && <XCircle className="w-3 h-3" />}
                        <span>{p.status === 'completed' ? 'Verified' : p.status}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-gray-500">
                      {new Date(p.createdAt).toLocaleDateString()} {new Date(p.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-gray-500 text-xs">
                    No deposit transactions recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
