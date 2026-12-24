export interface User {
  id: number;
  uid: string;
  email: string;
  name: string | null;
  role: string; // 'user' | 'admin'
  balance: number;
  status: string; // 'active' | 'suspended'
  customRate: number;
  customProviderUrl?: string | null;
  customProviderKey?: string | null;
  apiKey?: string | null;
  lastLoginAt?: string | null;
  lastIp?: string | null;
  spent?: number;
  saved?: number;
  totalDeposited?: number;
  todaySpent?: number;
  todayDeposited?: number;
  ordersCount?: number;
  activeOrdersCount?: number;
  todayOrdersCount?: number;
  createdAt: string;
}

export interface Category {
  id: number;
  name: string;
  status: string;
  sortOrder: number;
  icon?: string | null;
  createdAt: string;
}

export interface Provider {
  id: number;
  name: string;
  apiUrl: string;
  apiKey: string;
  status: string; // 'active' | 'inactive'
  balance: number;
  createdAt: string;
}

export interface Service {
  id: number;
  categoryId: number;
  name: string;
  description: string | null;
  pricePerThousand: number;
  minAmount: number;
  maxAmount: number;
  status: string;
  categoryName?: string;
  categoryIcon?: string | null;
  providerId: number | null;
  providerServiceId: string | null;
  providerRate?: number | null;
  profitPercent?: number | null;
  discountPercent?: number | null;
  sortOrder?: number;
  icon?: string | null;
}

export interface Order {
  id: number;
  link: string;
  quantity: number;
  charge: number;
  status: string; // 'pending' | 'processing' | 'completed' | 'partial' | 'cancelled' | 'refunded'
  startCount: number;
  remains: number;
  refillStatus: string; // 'none' | 'requested' | 'completed' | 'rejected'
  createdAt: string;
  serviceId?: number;
  serviceName?: string;
  userEmail?: string;
  userName?: string | null;
  providerOrderId?: string | null;
  providerName?: string;
}

export interface Payment {
  id: number;
  amount: number;
  paymentMethod: string;
  transactionId: string;
  status: string;
  createdAt: string;
}

export interface Ticket {
  id: number;
  userId?: number;
  subject: string;
  status: string; // 'open' | 'answered' | 'closed'
  createdAt: string;
  userEmail?: string;
  userName?: string | null;
}

export interface TicketMessage {
  id: number;
  message: string;
  createdAt: string;
  senderName: string | null;
  senderRole: string;
}

export interface Announcement {
  id: number;
  title: string;
  content: string;
  type: string; // 'info' | 'success' | 'warning' | 'danger'
  status: string;
  createdAt: string;
}

export interface DashboardBanner {
  id: string;
  status: 'enabled' | 'disabled';
  badge: string;
  title: string;
  subtitle: string;
  btnText: string;
  btnLink: string;
  theme?: 'purple' | 'emerald' | 'rose' | 'amber' | 'blue';
  icon?: 'gift' | 'sparkles' | 'zap' | 'tag' | 'wallet' | 'flame';
}

export interface Coupon {
  id: number;
  code: string;
  discountPercent: number;
  maxUsage: number | null;
  usageCount: number;
  status: string;
  createdAt: string;
}

export interface Affiliate {
  id: number;
  userId: number;
  referralCode: string;
  earnings: number;
  visits: number;
  createdAt: string;
}

export interface RewardTransaction {
  id: number;
  userId: number;
  type: 'referral_commission' | 'points_earned' | 'points_redeemed' | 'cashback' | string;
  amount: number;
  points: number;
  description: string;
  createdAt: string;
}

export interface ActivityLog {
  id: number;
  action: string;
  details: string | null;
  ipAddress: string | null;
  createdAt: string;
  userEmail?: string;
}

export interface SystemSetting {
  key: string;
  value: string;
}

export interface Blog {
  id: number;
  title: string;
  slug: string;
  content: string;
  authorId: number | null;
  status: string; // 'published' | 'draft'
  coverImage: string | null;
  createdAt: string;
  updatedAt: string;
  authorName?: string | null;
}

export interface Appointment {
  id: number | string;
  name: string;
  email: string;
  phone?: string | null;
  date: string;
  timeSlot: string;
  serviceType?: string | null;
  message?: string | null;
  status: string; // 'pending' | 'confirmed' | 'completed' | 'cancelled'
  userId?: number | null;
  createdAt: string;
}

export interface AdminStats {
  usersCount: number;
  ordersCount: number;
  totalRevenue: number;
  totalDeposited: number;
  todayRevenue: number;
  todayOrdersCount: number;
  todayDeposited: number;
  todayDepositsCount: number;
  statusChart: { status: string; count: number }[];
}

export type CryptoTransactionStatus = 'pending' | 'confirming' | 'completed' | 'expired' | 'failed';

export interface CryptoNetworkOption {
  id: string;
  label: string;
  currency: string;
  network: string;
}

export interface CryptoGatewayConfig {
  enabled: boolean;
  configured: boolean;
  provider: string;
  title: string;
  minDepositUsdt: number;
  minDepositInr: number;
  inrPerUsdt: number;
  autoLiveRate?: boolean;
  liveRateSource?: string;
  liveRateUpdatedAt?: string;
  networks: CryptoNetworkOption[];
  instructions: string;
}

export interface CryptoTransaction {
  id: number;
  userId: number;
  paymentId?: number | null;
  orderId: string;
  provider: string;
  providerPaymentId?: string | null;
  fiatAmount: number;
  fiatCurrency: string;
  usdAmount: number;
  cryptoAmount?: number | null;
  cryptoCurrency: string;
  network: string;
  payAddress?: string | null;
  paymentUrl?: string | null;
  qrCodeData?: string | null;
  txHash?: string | null;
  status: CryptoTransactionStatus | string;
  credited: number;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  userEmail?: string | null;
  userName?: string | null;
}

export interface AdminCryptoStatus {
  provider: string;
  configured: boolean;
  apiKeyConfigured: boolean;
  merchantIdConfigured: boolean;
  webhookSecretConfigured: boolean;
  webhookUrl: string;
  rateMode?: string;
  liveUsdtInrRate?: number;
  liveRateSource?: string;
  liveRateUpdatedAt?: string;
  supportedNetworks: CryptoNetworkOption[];
}

export type PaytmTransactionStatus = 'pending' | 'confirming' | 'completed' | 'expired' | 'failed';

export interface PaytmGatewayConfig {
  enabled: boolean;
  configured: boolean;
  mode?: 'gateway' | 'qr_utr';
  env: 'production' | 'staging';
  title: string;
  minDepositInr: number;
  instructions: string;
  vpa?: string | null;
  merchantName?: string | null;
  customQrUrl?: string | null;
}

export interface PaytmTransaction {
  id: number;
  userId: number;
  paymentId?: number | null;
  orderId: string;
  mid: string;
  amount: number;
  currency: string;
  txnToken?: string | null;
  paytmTxnId?: string | null;
  bankTxnId?: string | null;
  paymentMode?: string | null;
  paymentUrl?: string | null;
  qrCodeData?: string | null;
  status: PaytmTransactionStatus | string;
  respCode?: string | null;
  respMsg?: string | null;
  credited: number;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  userEmail?: string | null;
  userName?: string | null;
}

export interface AdminPaytmStatus {
  mode?: 'gateway' | 'qr_utr';
  env: 'production' | 'staging';
  website: string;
  configured: boolean;
  midConfigured: boolean;
  keyConfigured: boolean;
  vpa?: string;
  merchantId?: string;
  webhookUrl: string;
  callbackUrl: string;
}



