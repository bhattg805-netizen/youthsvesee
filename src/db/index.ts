import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema';

const { Pool } = pg;

// Function to normalize and sanitize database connection string
export function normalizeDatabaseUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  let url = raw.trim();

  // 1. Remove bracket placeholders e.g. postgres:[mukulbhatt@123]@... -> postgres:mukulbhatt%40123@...
  url = url.replace(/:\[([^\]]+)\]@/, (_m, p) => ':' + encodeURIComponent(p) + '@');

  // 2. If password contains unescaped special characters (e.g. '@' or '#'), encode it properly
  const match = url.match(/^(postgres(?:ql)?:\/\/[^:]+):([^@]+)@(.+)$/);
  if (match) {
    const [, protocolAndUser, rawPassword, rest] = match;
    if (rawPassword.includes('@') || rawPassword.includes('#') || rawPassword.includes('[') || rawPassword.includes(']')) {
      const decoded = decodeURIComponent(rawPassword);
      url = `${protocolAndUser}:${encodeURIComponent(decoded)}@${rest}`;
    }
  }

  // 3. Supabase IPv4 compatibility:
  // Supabase direct connection (db.<ref>.supabase.co:5432) is IPv6-only.
  // When running on Cloud Run, Vercel, or IPv4 networks, route through pooler.
  if (url.includes('db.esyfiidahljvwjqcvskg.supabase.co')) {
    url = url
      .replace('postgresql://postgres:', 'postgresql://postgres.esyfiidahljvwjqcvskg:')
      .replace('postgres://postgres:', 'postgres://postgres.esyfiidahljvwjqcvskg:')
      .replace('db.esyfiidahljvwjqcvskg.supabase.co:5432', 'aws-0-ap-northeast-2.pooler.supabase.com:6543')
      .replace('db.esyfiidahljvwjqcvskg.supabase.co', 'aws-0-ap-northeast-2.pooler.supabase.com:6543');
  } else if (url.includes('pooler.supabase.com:5432') || url.includes('supabase.co:5432')) {
    url = url.replace(':5432', ':6543');
  }

  return url;
}

function getRawDatabaseUrl(): string | undefined {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.SUPABASE_DB_URL
  );
}

// Check if external or Cloud SQL database credentials are provided
export const isDatabaseConfigured = Boolean(
  (process.env.SQL_HOST && process.env.SQL_HOST !== 'localhost' && process.env.SQL_HOST !== '127.0.0.1') ||
  (process.env.SQL_HOST && (process.env.SQL_USER || process.env.SQL_ADMIN_USER) && process.env.SQL_DB_NAME) ||
  getRawDatabaseUrl()
);

// In-Memory Database Store for offline / local preview operation
const now = new Date();
const defaultSettingsList = [
  { key: 'websiteName', value: 'YouthSMM' },
  { key: 'defaultLanguage', value: 'en' },
  { key: 'whatsappNumber', value: '8795005604' },
  { key: 'telegramUsername', value: '@securesmmtursted' },
  { key: 'activeTheme', value: 'candid' },
  { key: 'allUpiStatus', value: 'enabled' },
  { key: 'googleLoginStatus', value: 'enabled' },
  { key: 'bharatpeStatus', value: 'linked' },
  { key: 'bharatpeMerchantName', value: 'PRIYA' },
  { key: 'bharatpeVpa', value: 'BHARATPE2H0D0Q1Y4T29351@unitype' },
  { key: 'bharatpePhone', value: '8795005604' },
  { key: 'inrToUsdRate', value: '0.012' },
  { key: 'inrToEurRate', value: '0.011' },
  { key: 'inrToPkrRate', value: '3.32' },
  { key: 'autoPriceSyncEnabled', value: 'true' },
  { key: 'autoPriceSyncDirection', value: 'increase_only' },
  { key: 'autoPriceSyncDefaultProfit', value: '30' },
  { key: 'autoPriceSyncIntervalMinutes', value: '15' },
];

let nextEntityId = 100;

export const memoryStore: Record<string, any[]> = {
  settings: defaultSettingsList.map((s, idx) => ({
    id: idx + 1,
    key: s.key,
    value: s.value,
    createdAt: now,
    created_at: now,
    updatedAt: now,
    updated_at: now,
  })),
  users: [
    {
      id: 1,
      uid: 'admin-bhattg805',
      email: 'bhattg805@gmail.com',
      name: 'Bhatt Admin',
      role: 'admin',
      balance: 1000.0,
      status: 'active',
      customRate: 1.0,
      custom_rate: 1.0,
      customProviderUrl: null,
      custom_provider_url: null,
      customProviderKey: null,
      custom_provider_key: null,
      apiKey: 'ADMIN_TEST_API_KEY_805',
      api_key: 'ADMIN_TEST_API_KEY_805',
      password: '',
      createdAt: now,
      created_at: now,
    },
  ],
  categories: [
    { id: 1, name: 'Instagram Followers', status: 'active', sortOrder: 1, sort_order: 1, icon: 'instagram', createdAt: now, created_at: now },
    { id: 2, name: 'Instagram Likes & Views', status: 'active', sortOrder: 2, sort_order: 2, icon: 'instagram', createdAt: now, created_at: now },
    { id: 3, name: 'Telegram Members & Channel', status: 'active', sortOrder: 3, sort_order: 3, icon: 'telegram', createdAt: now, created_at: now },
    { id: 4, name: 'YouTube Views & Subscribers', status: 'active', sortOrder: 4, sort_order: 4, icon: 'youtube', createdAt: now, created_at: now },
    { id: 5, name: 'Facebook Likes & Followers', status: 'active', sortOrder: 5, sort_order: 5, icon: 'facebook', createdAt: now, created_at: now },
  ],
  services: [],
  orders: [],
  providers: [],
  payments: [],
  cryptoTransactions: [],
  paytmTransactions: [],
  coupons: [],
  tickets: [],
  ticketMessages: [],
  announcements: [],
  activityLogs: [],
  blogs: [],
  appointments: [],
  affiliates: [],
  referrals: [],
  favoriteServices: [],
  childPanels: [],
  refillRequests: [],
  userRewards: [],
  rewardTransactions: [],
};

function normalizeMemoryTableName(rawTable: string): string {
  const clean = rawTable.replace(/["`\s]/g, '').trim();
  const map: Record<string, string> = {
    ticket_messages: 'ticketMessages',
    activity_logs: 'activityLogs',
    favorite_services: 'favoriteServices',
    child_panels: 'childPanels',
    refill_requests: 'refillRequests',
    crypto_transactions: 'cryptoTransactions',
    paytm_transactions: 'paytmTransactions',
    user_rewards: 'userRewards',
    reward_transactions: 'rewardTransactions',
  };
  return map[clean] || clean;
}

function splitTopLevelCommas(str: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let inSingleQuote = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "'" && str[i - 1] !== '\\') {
      inSingleQuote = !inSingleQuote;
      current += ch;
      continue;
    }
    if (!inSingleQuote) {
      if (ch === '(') depth++;
      else if (ch === ')' && depth > 0) depth--;
      else if (ch === ',' && depth === 0) {
        if (current.trim()) parts.push(current.trim());
        current = '';
        continue;
      }
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

interface ParsedSelectCol {
  raw: string;
  table?: string;
  col: string;
  alias?: string;
}

function extractSelectedColumns(queryText: string): ParsedSelectCol[] {
  let rawColsStr = '';
  const selectMatch = queryText.match(/^\s*select\s+([\s\S]+?)\s+from\s+/i);
  if (selectMatch) {
    rawColsStr = selectMatch[1];
  } else {
    const returningMatch = queryText.match(/\breturning\s+([\s\S]+?)(?:$|;)/i);
    if (returningMatch) {
      rawColsStr = returningMatch[1];
    }
  }
  if (!rawColsStr) return [];

  const rawCols = splitTopLevelCommas(rawColsStr);
  return rawCols.map((c) => {
    const trimmed = c.trim();
    const aliasMatch = trimmed.match(/^(.*?)\s+as\s+"?([a-zA-Z0-9_]+)"?$/i);
    const expr = aliasMatch ? aliasMatch[1].trim() : trimmed;
    const alias = aliasMatch ? aliasMatch[2] : undefined;

    // Plain column or table.col reference
    if (!expr.includes('(') && !expr.includes(' ')) {
      const parts = expr.split('.');
      if (parts.length > 1) {
        const table = parts[0].replace(/["`\s]/g, '');
        const col = parts[1].replace(/["`\s]/g, '');
        return { raw: trimmed, table, col, alias };
      }
      return { raw: trimmed, col: expr.replace(/["`\s]/g, ''), alias };
    }

    return { raw: trimmed, col: alias || expr, alias };
  });
}

function getValueForCol(r: any, target: { table?: string; col: string }): any {
  const { table, col } = target;
  if (table === 'categories') {
    if (col === 'name') return r.categoryName ?? r.category_name ?? r.name ?? null;
    if (col === 'icon') return r.categoryIcon ?? r.category_icon ?? r.icon ?? null;
    if (col === 'id') return r.categoryId ?? r.category_id ?? 1;
    if (col === 'sort_order' || col === 'sortOrder') return r.sortOrder ?? r.sort_order ?? 1;
  }
  if (table === 'users' && (r.userEmail !== undefined || r.user_email !== undefined || r.userId !== undefined)) {
    if (col === 'email') return r.userEmail ?? r.user_email ?? r.email ?? null;
    if (col === 'name') return r.userName ?? r.user_name ?? r.name ?? null;
  }
  if (table === 'providers' && r.providerName !== undefined) {
    if (col === 'name') return r.providerName ?? null;
  }
  if (r[col] !== undefined && r[col] !== null) return r[col];
  const camel = col.replace(/_([a-z])/g, (_, l) => l.toUpperCase());
  if (r[camel] !== undefined && r[camel] !== null) return r[camel];
  const snake = col.replace(/[A-Z]/g, (l) => `_${l.toLowerCase()}`);
  if (r[snake] !== undefined && r[snake] !== null) return r[snake];
  return null;
}

function resolveLiteralOrParam(token: string, params: any[]): any {
  const t = token.trim();
  const paramMatch = t.match(/^\$(\d+)$/);
  if (paramMatch) {
    const idx = parseInt(paramMatch[1], 10) - 1;
    return idx >= 0 && idx < params.length ? params[idx] : null;
  }
  if (/^now\(\)$/i.test(t)) {
    return new Date();
  }
  const intervalMatch = t.match(/^now\(\)\s*([+-])\s*interval\s+'(\d+)\s+(second|seconds|minute|minutes|hour|hours|day|days)'$/i);
  if (intervalMatch) {
    const sign = intervalMatch[1] === '-' ? -1 : 1;
    const amount = parseInt(intervalMatch[2], 10) || 0;
    const unit = intervalMatch[3].toLowerCase();
    const unitMs = unit.startsWith('second')
      ? 1000
      : unit.startsWith('minute')
      ? 60_000
      : unit.startsWith('hour')
      ? 3_600_000
      : 86_400_000;
    return new Date(Date.now() + sign * amount * unitMs);
  }
  if ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"'))) {
    return t.slice(1, -1);
  }
  if (t.toLowerCase() === 'null') return null;
  if (t.toLowerCase() === 'true') return true;
  if (t.toLowerCase() === 'false') return false;
  const num = Number(t);
  if (!isNaN(num) && t !== '') return num;
  return t;
}

function splitTopLevelKeyword(str: string, keyword: 'AND' | 'OR'): string[] {
  const result: string[] = [];
  let current = '';
  let depth = 0;
  let inSingleQuote = false;
  const kwLen = keyword.length;

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "'" && str[i - 1] !== '\\') {
      inSingleQuote = !inSingleQuote;
      current += ch;
      continue;
    }
    if (!inSingleQuote) {
      if (ch === '(') depth++;
      else if (ch === ')' && depth > 0) depth--;
      else if (depth === 0) {
        const slice = str.slice(i, i + kwLen).toUpperCase();
        const prevChar = i === 0 ? ' ' : str[i - 1];
        const nextChar = i + kwLen >= str.length ? ' ' : str[i + kwLen];
        if (slice === keyword && /[\s()]/.test(prevChar) && /[\s(]/.test(nextChar)) {
          if (current.trim()) result.push(current.trim());
          current = '';
          i += kwLen - 1;
          continue;
        }
      }
    }
    current += ch;
  }
  if (current.trim()) result.push(current.trim());
  return result;
}

function compareValues(rowVal: any, targetVal: any, op: string): boolean {
  if (targetVal instanceof Date || rowVal instanceof Date) {
    const rTime = rowVal ? new Date(rowVal).getTime() : NaN;
    const tTime = targetVal ? new Date(targetVal).getTime() : NaN;
    if (!isNaN(rTime) && !isNaN(tTime)) {
      if (op === '>=') return rTime >= tTime;
      if (op === '<=') return rTime <= tTime;
      if (op === '>') return rTime > tTime;
      if (op === '<') return rTime < tTime;
      if (op === '!=' || op === '<>') return rTime !== tTime;
      return rTime === tTime;
    }
  }

  if (op === '=' || op === '!=' || op === '<>') {
    const eq =
      rowVal === targetVal ||
      String(rowVal ?? '') === String(targetVal ?? '') ||
      (rowVal !== null &&
        rowVal !== undefined &&
        targetVal !== null &&
        targetVal !== undefined &&
        !isNaN(Number(rowVal)) &&
        !isNaN(Number(targetVal)) &&
        Number(rowVal) === Number(targetVal));
    return op === '=' ? eq : !eq;
  }

  const rNum = Number(rowVal);
  const tNum = Number(targetVal);
  if (!isNaN(rNum) && !isNaN(tNum)) {
    if (op === '>=') return rNum >= tNum;
    if (op === '<=') return rNum <= tNum;
    if (op === '>') return rNum > tNum;
    if (op === '<') return rNum < tNum;
  }

  const rStr = String(rowVal ?? '');
  const tStr = String(targetVal ?? '');
  if (op === '>=') return rStr >= tStr;
  if (op === '<=') return rStr <= tStr;
  if (op === '>') return rStr > tStr;
  if (op === '<') return rStr < tStr;
  return false;
}

function evaluateCondition(row: any, cond: string, params: any[]): boolean {
  let expr = cond.trim();
  while (expr.startsWith('(') && expr.endsWith(')')) {
    // Only strip outer parens if they wrap the whole condition
    let depth = 0;
    let wrapsAll = true;
    for (let i = 0; i < expr.length; i++) {
      if (expr[i] === '(') depth++;
      else if (expr[i] === ')') depth--;
      if (depth === 0 && i < expr.length - 1) {
        wrapsAll = false;
        break;
      }
    }
    if (wrapsAll) {
      expr = expr.slice(1, -1).trim();
    } else {
      break;
    }
  }

  if (!expr) return true;

  const orParts = splitTopLevelKeyword(expr, 'OR');
  if (orParts.length > 1) {
    return orParts.some((part) => evaluateCondition(row, part, params));
  }

  const andParts = splitTopLevelKeyword(expr, 'AND');
  if (andParts.length > 1) {
    return andParts.every((part) => evaluateCondition(row, part, params));
  }

  // LOWER("col") = val
  const lowerEqMatch = expr.match(/^lower\s*\(\s*(?:[a-zA-Z0-9_]+\.)?"?([a-zA-Z0-9_]+)"?\s*\)\s*(=|!=|<>|in)\s*(.+)$/i);
  if (lowerEqMatch) {
    const col = lowerEqMatch[1];
    const op = lowerEqMatch[2].toLowerCase();
    const rhs = lowerEqMatch[3].trim();
    const rowVal = String(getValueForCol(row, { col }) ?? '').toLowerCase();
    if (op === 'in') {
      const inner = rhs.replace(/^\(|\)$/g, '');
      const vals = splitTopLevelCommas(inner).map((v) => String(resolveLiteralOrParam(v, params) ?? '').toLowerCase());
      return vals.includes(rowVal);
    }
    const targetVal = String(resolveLiteralOrParam(rhs, params) ?? '').toLowerCase();
    return op === '=' ? rowVal === targetVal : rowVal !== targetVal;
  }

  // col IS NULL / IS NOT NULL
  const isNullMatch = expr.match(/^(?:[a-zA-Z0-9_]+\.)?"?([a-zA-Z0-9_]+)"?\s+is\s+(not\s+)?null$/i);
  if (isNullMatch) {
    const col = isNullMatch[1];
    const isNot = Boolean(isNullMatch[2]);
    const val = getValueForCol(row, { col });
    const empty = val === null || val === undefined || val === '';
    return isNot ? !empty : empty;
  }

  // col NOT IN (...) / col IN (...)
  const inMatch = expr.match(/^(?:[a-zA-Z0-9_]+\.)?"?([a-zA-Z0-9_]+)"?\s+(not\s+)?in\s*\(([^)]+)\)$/i);
  if (inMatch) {
    const col = inMatch[1];
    const isNot = Boolean(inMatch[2]);
    const tokens = splitTopLevelCommas(inMatch[3]);
    const targetValues = tokens.map((t) => resolveLiteralOrParam(t, params));
    const val = getValueForCol(row, { col });
    const matched = targetValues.some((tv) => compareValues(val, tv, '='));
    return isNot ? !matched : matched;
  }

  // col op value (=, !=, <>, >=, <=, >, <)
  const cmpMatch = expr.match(/^(?:[a-zA-Z0-9_]+\.)?"?([a-zA-Z0-9_]+)"?\s*(>=|<=|<>|!=|=|>|<)\s*(.+)$/i);
  if (cmpMatch) {
    const col = cmpMatch[1];
    const op = cmpMatch[2];
    const rhs = cmpMatch[3].trim();
    const targetVal = resolveLiteralOrParam(rhs, params);
    const val = getValueForCol(row, { col });
    return compareValues(val, targetVal, op);
  }

  return true;
}

// Robust WHERE condition matcher for in-memory SQL execution
function matchesWhere(row: any, queryText: string, norm: string, params: any[]): boolean {
  if (!norm.includes(' where ')) return true;
  const whereMatch = queryText.match(/\bwhere\s+([\s\S]+?)(?:\s+group\s+by\b|\s+order\s+by\b|\s+limit\b|\s+offset\b|\s+returning\b|$)/i);
  if (!whereMatch) return true;
  return evaluateCondition(row, whereMatch[1], params);
}

function evaluateAggregateExpr(rows: any[], expr: string, params: any[]): any {
  const clean = expr.trim();
  const norm = clean.toLowerCase();

  // COUNT(*)
  if (/^count\s*\(\s*\*\s*\)$/i.test(norm)) {
    return rows.length;
  }

  // COALESCE(SUM(...), 0) or SUM(...)
  const sumInnerMatch = clean.match(/^(?:coalesce\s*\(\s*)?sum\s*\(\s*([\s\S]+?)\s*\)\s*(?:,\s*0\s*\))?$/i);
  if (sumInnerMatch) {
    const inner = sumInnerMatch[1].trim();

    // CASE WHEN <cond> THEN <val> ELSE <fallback> END
    const caseMatch = inner.match(/^case\s+when\s+([\s\S]+?)\s+then\s+([\s\S]+?)\s+else\s+([\s\S]+?)\s+end$/i);
    if (caseMatch) {
      const condExpr = caseMatch[1].trim();
      const thenExpr = caseMatch[2].trim();
      const elseExpr = caseMatch[3].trim();
      let total = 0;
      for (const row of rows) {
        const chosenExpr = evaluateCondition(row, condExpr, params) ? thenExpr : elseExpr;
        const colRefMatch = chosenExpr.match(/^(?:[a-zA-Z0-9_]+\.)?"?([a-zA-Z0-9_]+)"?$/);
        let val: any;
        if (colRefMatch && isNaN(Number(chosenExpr)) && !chosenExpr.startsWith('$') && !chosenExpr.startsWith("'")) {
          val = getValueForCol(row, { col: colRefMatch[1] });
        } else {
          val = resolveLiteralOrParam(chosenExpr, params);
        }
        total += Number(val) || 0;
      }
      return total;
    }

    // Simple column sum: sum("charge")
    const colMatch = inner.match(/^(?:[a-zA-Z0-9_]+\.)?"?([a-zA-Z0-9_]+)"?$/);
    if (colMatch) {
      const col = colMatch[1];
      let total = 0;
      for (const row of rows) {
        total += Number(getValueForCol(row, { col })) || 0;
      }
      return total;
    }
  }

  // COALESCE("col", 'default')
  const coalesceMatch = clean.match(/^coalesce\s*\(\s*(?:[a-zA-Z0-9_]+\.)?"?([a-zA-Z0-9_]+)"?\s*,\s*(.+?)\s*\)$/i);
  if (coalesceMatch) {
    const col = coalesceMatch[1];
    const fallback = resolveLiteralOrParam(coalesceMatch[2], params);
    const val = rows[0] ? getValueForCol(rows[0], { col }) : null;
    return val ?? fallback;
  }

  return null;
}

// Function to apply SET updates to a record
function applySetClause(record: any, queryText: string, params: any[]) {
  const setMatch = queryText.match(/set\s+([\s\S]*?)(?:\s+where|\s+returning|$)/i);
  if (setMatch) {
    const setClause = setMatch[1].trim();
    const caseMatch = setClause.match(/^"?([a-zA-Z0-9_]+)"?\s*=\s*case\s+(?:[a-zA-Z0-9_]+\.)?"?([a-zA-Z0-9_]+)"?\s+([\s\S]+?)\s+end$/i);
    if (caseMatch) {
      const targetCol = caseMatch[1];
      const switchCol = caseMatch[2];
      const switchVal = getValueForCol(record, { col: switchCol });
      const whenRegex = /when\s+(\$\d+|'[^']*'|\d+)\s+then\s+(\$\d+|'[^']*'|-?\d+(?:\.\d+)?|null)/gi;
      let wm: RegExpExecArray | null;
      while ((wm = whenRegex.exec(caseMatch[3])) !== null) {
        const whenVal = resolveLiteralOrParam(wm[1], params);
        if (compareValues(switchVal, whenVal, '=')) {
          const thenVal = resolveLiteralOrParam(wm[2], params);
          record[targetCol] = thenVal;
          const camel = targetCol.replace(/_([a-z])/g, (_, l) => l.toUpperCase());
          record[camel] = thenVal;
          break;
        }
      }
      record.updatedAt = new Date();
      record.updated_at = new Date();
      return;
    }

    // Handle arithmetic expressions like "balance" = "users"."balance" + $1
    const arithRegex = /"?([a-zA-Z0-9_]+)"?\s*=\s*(?:[a-zA-Z0-9_."`]+)\s*([+\-])\s*\$(\d+)/g;
    let am: RegExpExecArray | null;
    const handledCols = new Set<string>();
    while ((am = arithRegex.exec(setClause)) !== null) {
      const col = am[1];
      const op = am[2];
      const pIdx = parseInt(am[3], 10) - 1;
      if (pIdx >= 0 && pIdx < params.length) {
        const delta = Number(params[pIdx]) || 0;
        const currentVal = Number(getValueForCol(record, { col })) || 0;
        const nextVal = op === '+' ? currentVal + delta : currentVal - delta;
        record[col] = nextVal;
        const camel = col.replace(/_([a-z])/g, (_, l) => l.toUpperCase());
        record[camel] = nextVal;
        handledCols.add(col);
      }
    }

    const regex = /"?([a-zA-Z0-9_]+)"?\s*=\s*(?:\$(\d+)|([^\s,]+))/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(setClause)) !== null) {
      const col = m[1];
      if (handledCols.has(col)) continue;
      if (m[2]) {
        const pIdx = parseInt(m[2], 10) - 1;
        if (pIdx >= 0 && pIdx < params.length) {
          const val = params[pIdx];
          record[col] = val;
          const camel = col.replace(/_([a-z])/g, (_, l) => l.toUpperCase());
          record[camel] = val;
        }
      } else if (m[3]) {
        if (m[3].toLowerCase() === 'null') {
          record[col] = null;
          const camel = col.replace(/_([a-z])/g, (_, l) => l.toUpperCase());
          record[camel] = null;
        } else if (m[3].includes('+')) {
          const currentVal = Number(record[col]) || 0;
          record[col] = currentVal + 1;
          const camel = col.replace(/_([a-z])/g, (_, l) => l.toUpperCase());
          record[camel] = currentVal + 1;
        }
      }
    }
  }
  record.updatedAt = new Date();
  record.updated_at = new Date();
}

// Robust In-Memory SQL Query Emulator
export function executeInMemoryQuery(queryText: string, params: any[] = [], isArrayMode = false) {
  const norm = queryText.toLowerCase().trim();
  if (norm === 'begin' || norm.startsWith('begin ') || norm === 'commit' || norm === 'rollback' || norm.startsWith('savepoint') || norm.startsWith('release savepoint')) {
    return { command: norm.split(/\s+/)[0].toUpperCase(), rowCount: 0, rows: [], fields: [] };
  }
  const command = norm.startsWith('insert')
    ? 'INSERT'
    : norm.startsWith('update')
    ? 'UPDATE'
    : norm.startsWith('delete')
    ? 'DELETE'
    : 'SELECT';

  // 1. SELECT QUERIES
  if (command === 'SELECT') {
    let rows: any[] = [];

    if (norm.includes('from "settings"') || norm.includes('from settings')) {
      rows = [...memoryStore.settings];
      if (norm.includes(' where ')) {
        rows = rows.filter((s) => matchesWhere(s, queryText, norm, params));
      }
    } else if (norm.includes('from "orders"') || norm.includes('from orders')) {
      rows = memoryStore.orders.map((o) => {
        const u = memoryStore.users.find((usr) => usr.id === (o.userId ?? o.user_id));
        return {
          ...o,
          userEmail: u?.email ?? o.userEmail ?? null,
          user_email: u?.email ?? o.user_email ?? null,
          userName: u?.name ?? o.userName ?? null,
          user_name: u?.name ?? o.user_name ?? null,
        };
      });

      if (norm.includes(' where ') && norm.includes('is null') && norm.includes('provider_order_id') && !norm.includes(' and ')) {
        const targetStatus = String(params[0] || 'pending').toLowerCase();
        rows = rows.filter(
          (o) =>
            (!o.providerOrderId && !o.provider_order_id) &&
            String(o.status || '').toLowerCase() === targetStatus
        );
      } else if (norm.includes(' where ')) {
        rows = rows.filter((o) => matchesWhere(o, queryText, norm, params));
      }
    } else if (norm.includes('from "services"') || norm.includes('from services')) {
      rows = memoryStore.services.map((s) => {
        const cat = memoryStore.categories.find((c) => c.id === (s.categoryId || s.category_id));
        const prov = memoryStore.providers.find((p) => p.id === (s.providerId || s.provider_id));
        return {
          ...s,
          sortOrder: s.sortOrder ?? s.sort_order ?? 0,
          sort_order: s.sort_order ?? s.sortOrder ?? 0,
          categoryName: cat?.name || s.categoryName || 'General',
          category_name: cat?.name || s.categoryName || 'General',
          categoryIcon: cat?.icon || s.categoryIcon || 'globe',
          category_icon: cat?.icon || s.categoryIcon || 'globe',
          providerName: prov?.name || s.providerName || null,
        };
      });
      if (norm.includes(' where ')) {
        rows = rows.filter((s) => matchesWhere(s, queryText, norm, params));
      }
    } else if (norm.includes('from "categories"') || norm.includes('from categories')) {
      rows = memoryStore.categories ? [...memoryStore.categories] : [];
      if (norm.includes(' where ')) {
        rows = rows.filter((c) => matchesWhere(c, queryText, norm, params));
      }
    } else if (norm.includes('from "users"') || norm.includes('from users')) {
      rows = [...memoryStore.users];
      if (norm.includes(' where ')) {
        rows = rows.filter((u) => matchesWhere(u, queryText, norm, params));
      }
    } else if (norm.includes('from "payments"') || norm.includes('from payments')) {
      rows = memoryStore.payments.map((p) => {
        const u = memoryStore.users.find((usr) => usr.id === (p.userId ?? p.user_id));
        return {
          ...p,
          userEmail: u?.email ?? p.userEmail ?? null,
          user_email: u?.email ?? p.user_email ?? null,
          userName: u?.name ?? p.userName ?? null,
          user_name: u?.name ?? p.user_name ?? null,
        };
      });
      if (norm.includes(' where ')) {
        rows = rows.filter((p) => matchesWhere(p, queryText, norm, params));
      }
    } else if (norm.includes('from "crypto_transactions"') || norm.includes('from crypto_transactions')) {
      rows = memoryStore.cryptoTransactions.map((c) => {
        const u = memoryStore.users.find((usr) => usr.id === (c.userId ?? c.user_id));
        return {
          ...c,
          userEmail: u?.email ?? c.userEmail ?? null,
          user_email: u?.email ?? c.user_email ?? null,
          userName: u?.name ?? c.userName ?? null,
          user_name: u?.name ?? c.user_name ?? null,
        };
      });
      if (norm.includes(' where ')) {
        rows = rows.filter((c) => matchesWhere(c, queryText, norm, params));
      }
    } else if (norm.includes('from "paytm_transactions"') || norm.includes('from paytm_transactions')) {
      rows = memoryStore.paytmTransactions.map((p) => {
        const u = memoryStore.users.find((usr) => usr.id === (p.userId ?? p.user_id));
        return {
          ...p,
          userEmail: u?.email ?? p.userEmail ?? null,
          user_email: u?.email ?? p.user_email ?? null,
          userName: u?.name ?? p.userName ?? null,
          user_name: u?.name ?? p.user_name ?? null,
        };
      });
      if (norm.includes(' where ')) {
        rows = rows.filter((p) => matchesWhere(p, queryText, norm, params));
      }
    } else if (norm.includes('from "providers"') || norm.includes('from providers')) {
      rows = [...memoryStore.providers];
      if (norm.includes(' where ')) {
        rows = rows.filter((p) => matchesWhere(p, queryText, norm, params));
      }
    } else if (norm.includes('from "tickets"') || norm.includes('from tickets')) {
      rows = [...memoryStore.tickets];
      if (norm.includes(' where ')) {
        rows = rows.filter((t) => matchesWhere(t, queryText, norm, params));
      }
    } else if (norm.includes('from "ticket_messages"') || norm.includes('from ticket_messages')) {
      rows = [...memoryStore.ticketMessages];
      if (norm.includes(' where ')) {
        rows = rows.filter((tm) => matchesWhere(tm, queryText, norm, params));
      }
    } else if (norm.includes('from "appointments"') || norm.includes('from appointments')) {
      rows = [...memoryStore.appointments];
      if (norm.includes(' where ')) {
        rows = rows.filter((a) => matchesWhere(a, queryText, norm, params));
      }
    } else {
      const match = norm.match(/\bfrom\s+"?([a-zA-Z0-9_]+)"?/);
      const tableName = match ? normalizeMemoryTableName(match[1]) : '';
      rows = memoryStore[tableName] ? [...memoryStore[tableName]] : [];
      if (norm.includes(' where ')) {
        rows = rows.filter((r) => matchesWhere(r, queryText, norm, params));
      }
    }

    // Handle ORDER BY (multi-column)
    const orderBySection = queryText.match(/\border\s+by\s+([\s\S]+?)(?:\s+limit\b|\s+offset\b|$)/i);
    if (orderBySection) {
      const orderTerms = splitTopLevelCommas(orderBySection[1])
        .map((term) => {
          const m = term.trim().match(/^(?:[a-zA-Z0-9_]+\.)?"?([a-zA-Z0-9_]+)"?(?:\s+(asc|desc))?$/i);
          return m ? { col: m[1], isDesc: (m[2] || 'asc').toLowerCase() === 'desc' } : null;
        })
        .filter(Boolean) as { col: string; isDesc: boolean }[];
      if (orderTerms.length > 0) {
        rows.sort((a, b) => {
          for (const term of orderTerms) {
            const va = getValueForCol(a, { col: term.col });
            const vb = getValueForCol(b, { col: term.col });
            if (va === vb) continue;
            if (va === null || va === undefined) return 1;
            if (vb === null || vb === undefined) return -1;
            const cmp = va > vb ? 1 : -1;
            return term.isDesc ? -cmp : cmp;
          }
          return 0;
        });
      }
    }

    const selectedCols = extractSelectedColumns(queryText);
    const hasAggregate = /\b(count|sum|avg|min|max)\s*\(/i.test(queryText.split(/\bfrom\b/i)[0] || '');
    const groupByMatch = queryText.match(/\bgroup\s+by\s+(?:[a-zA-Z0-9_]+\.)?"?([a-zA-Z0-9_]+)"?/i);

    let outputRows: any[];

    if (groupByMatch) {
      const groupCol = groupByMatch[1];
      const groups = new Map<any, any[]>();
      for (const r of rows) {
        const key = getValueForCol(r, { col: groupCol });
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(r);
      }

      const groupedResults: any[] = [];
      for (const [groupKey, groupRows] of groups.entries()) {
        if (isArrayMode) {
          groupedResults.push(
            selectedCols.map((c) => {
              const expr = c.raw.replace(/\s+as\s+"?[a-zA-Z0-9_]+"?$/i, '').trim();
              if (/\b(count|sum|coalesce)\s*\(/i.test(expr)) {
                return evaluateAggregateExpr(groupRows, expr, params);
              }
              return c.col === groupCol ? groupKey : getValueForCol(groupRows[0], c);
            })
          );
        } else {
          const obj: any = {};
          selectedCols.forEach((c) => {
            const expr = c.raw.replace(/\s+as\s+"?[a-zA-Z0-9_]+"?$/i, '').trim();
            if (/\b(count|sum|coalesce)\s*\(/i.test(expr)) {
              obj[c.col] = evaluateAggregateExpr(groupRows, expr, params);
            } else {
              obj[c.col] = c.col === groupCol ? groupKey : getValueForCol(groupRows[0], c);
            }
          });
          groupedResults.push(obj);
        }
      }
      outputRows = groupedResults;
    } else if (hasAggregate) {
      if (isArrayMode) {
        outputRows = [
          selectedCols.map((c) => {
            const expr = c.raw.replace(/\s+as\s+"?[a-zA-Z0-9_]+"?$/i, '').trim();
            if (/\b(count|sum|coalesce)\s*\(/i.test(expr)) {
              return evaluateAggregateExpr(rows, expr, params);
            }
            return rows[0] ? getValueForCol(rows[0], c) : null;
          }),
        ];
      } else {
        const obj: any = {};
        selectedCols.forEach((c) => {
          const expr = c.raw.replace(/\s+as\s+"?[a-zA-Z0-9_]+"?$/i, '').trim();
          if (/\b(count|sum|coalesce)\s*\(/i.test(expr)) {
            obj[c.col] = evaluateAggregateExpr(rows, expr, params);
          } else {
            obj[c.col] = rows[0] ? getValueForCol(rows[0], c) : null;
          }
        });
        outputRows = [obj];
      }
    } else {
      // Handle LIMIT / OFFSET
      const offsetMatch = norm.match(/\boffset\s+\$?(\d+)/);
      if (offsetMatch) {
        const offsetNum = parseInt(offsetMatch[1], 10) || 0;
        rows = rows.slice(offsetNum);
      }
      const limitMatch = norm.match(/\blimit\s+\$?(\d+)/);
      if (limitMatch) {
        const limitParamMatch = queryText.match(/\blimit\s+\$(\d+)/i);
        const limitNum = limitParamMatch
          ? Number(params[parseInt(limitParamMatch[1], 10) - 1]) || 50
          : parseInt(limitMatch[1], 10) || 50;
        rows = rows.slice(0, limitNum);
      }

      if (isArrayMode) {
        if (selectedCols.length > 0) {
          outputRows = rows.map((r) => selectedCols.map((c) => getValueForCol(r, c)));
        } else {
          outputRows = rows.map((r) => Object.values(r));
        }
      } else {
        if (selectedCols.length > 0) {
          outputRows = rows.map((r) => {
            const obj: any = {};
            selectedCols.forEach((c) => {
              obj[c.col] = getValueForCol(r, c);
            });
            return obj;
          });
        } else {
          outputRows = rows;
        }
      }
    }

    return {
      command: 'SELECT',
      rowCount: outputRows.length,
      rows: outputRows,
      fields: [],
    };
  }

  // 2. INSERT QUERIES
  if (command === 'INSERT') {
    const tableMatch = norm.match(/into\s+"?([a-zA-Z0-9_]+)"?/);
    const tableName = tableMatch ? normalizeMemoryTableName(tableMatch[1]) : 'records';
    const insertMatch = queryText.match(/into\s+"?([a-zA-Z0-9_]+)"?\s*\(([^)]+)\)\s*values\s*\(([^)]+)\)/i);

    const record: any = { id: nextEntityId++ };
    if (insertMatch) {
      const cols = insertMatch[2].split(',').map((c) => c.replace(/["\s]/g, ''));
      const valTokens = insertMatch[3].split(',').map((v) => v.trim());
      cols.forEach((col, idx) => {
        const valToken = valTokens[idx];
        if (valToken && valToken.startsWith('$')) {
          const paramIdx = parseInt(valToken.slice(1), 10) - 1;
          if (paramIdx >= 0 && paramIdx < params.length) {
            record[col] = params[paramIdx];
            const camel = col.replace(/_([a-z])/g, (_, l) => l.toUpperCase());
            record[camel] = params[paramIdx];
          }
        } else if (valToken === 'default' && col === 'id') {
          // Keep existing generated record.id
        } else if (valToken && valToken !== 'default') {
          const literal = resolveLiteralOrParam(valToken, params);
          record[col] = literal;
          const camel = col.replace(/_([a-z])/g, (_, l) => l.toUpperCase());
          record[camel] = literal;
        }
      });
    } else {
      const colsMatch = queryText.match(/into\s+"?[a-zA-Z0-9_]+"?\s*\(([^)]+)\)/i);
      if (colsMatch) {
        const cols = colsMatch[1].split(',').map((c) => c.replace(/["\s]/g, ''));
        cols.forEach((col, idx) => {
          if (idx < params.length) {
            record[col] = params[idx];
            const camel = col.replace(/_([a-z])/g, (_, l) => l.toUpperCase());
            record[camel] = params[idx];
          }
        });
      }
    }

    if (!record.createdAt) record.createdAt = new Date();
    if (!record.created_at) record.created_at = record.createdAt;

    if (!memoryStore[tableName]) {
      memoryStore[tableName] = [];
    }

    if (tableName === 'settings' && record.key) {
      const existingIdx = memoryStore.settings.findIndex((s) => s.key === record.key);
      if (existingIdx >= 0) {
        memoryStore.settings[existingIdx] = {
          ...memoryStore.settings[existingIdx],
          ...record,
          updatedAt: new Date(),
          updated_at: new Date(),
        };
      } else {
        memoryStore.settings.push(record);
      }
    } else {
      memoryStore[tableName].push(record);
    }

    const selectedCols = extractSelectedColumns(queryText);
    let outputRows: any[];
    if (isArrayMode) {
      if (selectedCols.length > 0) {
        outputRows = [selectedCols.map((c) => getValueForCol(record, c))];
      } else {
        outputRows = [Object.values(record)];
      }
    } else {
      if (selectedCols.length > 0) {
        const obj: any = {};
        selectedCols.forEach((c) => {
          obj[c.col] = getValueForCol(record, c);
        });
        outputRows = [obj];
      } else {
        outputRows = [record];
      }
    }
    return {
      command: 'INSERT',
      rowCount: 1,
      rows: outputRows,
      fields: [],
    };
  }

  // 3. UPDATE QUERIES
  if (command === 'UPDATE') {
    const tableMatch = norm.match(/update\s+"?([a-zA-Z0-9_]+)"?/);
    const tableName = tableMatch ? normalizeMemoryTableName(tableMatch[1]) : '';
    const tableData = memoryStore[tableName] || [];

    const updatedRecords: any[] = [];
    if (tableName === 'settings' && norm.includes('where') && norm.includes('key')) {
      const targetKey = String(params[params.length - 1] || '').trim();
      const idx = tableData.findIndex((s) => s.key === targetKey);
      if (idx >= 0) {
        tableData[idx].value = String(params[0] ?? '');
        tableData[idx].updatedAt = new Date();
        tableData[idx].updated_at = new Date();
        updatedRecords.push(tableData[idx]);
      } else {
        const newSetting = {
          id: nextEntityId++,
          key: targetKey,
          value: String(params[0] ?? ''),
          createdAt: new Date(),
          created_at: new Date(),
          updatedAt: new Date(),
          updated_at: new Date(),
        };
        tableData.push(newSetting);
        updatedRecords.push(newSetting);
      }
    } else {
      for (const row of tableData) {
        if (matchesWhere(row, queryText, norm, params)) {
          applySetClause(row, queryText, params);
          updatedRecords.push(row);
        }
      }
    }

    const selectedCols = extractSelectedColumns(queryText);
    let outputRows: any[] = [];
    if (updatedRecords.length > 0) {
      if (isArrayMode) {
        if (selectedCols.length > 0) {
          outputRows = updatedRecords.map((r) => selectedCols.map((c) => getValueForCol(r, c)));
        } else {
          outputRows = updatedRecords.map((r) => Object.values(r));
        }
      } else {
        if (selectedCols.length > 0) {
          outputRows = updatedRecords.map((r) => {
            const obj: any = {};
            selectedCols.forEach((c) => {
              obj[c.col] = getValueForCol(r, c);
            });
            return obj;
          });
        } else {
          outputRows = updatedRecords;
        }
      }
    }
    return {
      command: 'UPDATE',
      rowCount: outputRows.length,
      rows: outputRows,
      fields: [],
    };
  }

  // 4. DELETE QUERIES
  if (command === 'DELETE') {
    const tableMatch = norm.match(/from\s+"?([a-zA-Z0-9_]+)"?/);
    const tableName = tableMatch ? normalizeMemoryTableName(tableMatch[1]) : '';
    let deletedCount = 0;

    if (memoryStore[tableName]) {
      if (!norm.includes(' where ')) {
        deletedCount = memoryStore[tableName].length;
        memoryStore[tableName] = [];
      } else {
        const beforeCount = memoryStore[tableName].length;
        memoryStore[tableName] = memoryStore[tableName].filter(
          (row) => !matchesWhere(row, queryText, norm, params)
        );
        deletedCount = beforeCount - memoryStore[tableName].length;
      }
    }

    return {
      command: 'DELETE',
      rowCount: deletedCount,
      rows: [],
      fields: [],
    };
  }

  return {
    command: 'SELECT',
    rowCount: 0,
    rows: [],
    fields: [],
  };
}

let dbOfflineWarned = false;
let schemaMigrationPromise: Promise<void> | null = null;
let schemaMigrated = false;

export const dbRuntimeStatus = {
  mode: 'memory' as 'postgres' | 'cloudsql' | 'memory' | 'fallback',
  configured: isDatabaseConfigured,
  lastError: null as string | null,
};

// Safely ensure any columns/tables added in updates exist on existing PostgreSQL databases
export async function ensureSchemaReady(rawQueryFn: (sql: string) => Promise<any>): Promise<void> {
  if (schemaMigrated) return;
  if (schemaMigrationPromise) return schemaMigrationPromise;

  schemaMigrationPromise = (async () => {
    const statements = [
      `CREATE TABLE IF NOT EXISTS users (id SERIAL PRIMARY KEY, uid TEXT NOT NULL UNIQUE, email TEXT NOT NULL UNIQUE, name TEXT, role TEXT NOT NULL DEFAULT 'user', balance DOUBLE PRECISION NOT NULL DEFAULT 0.0, status TEXT NOT NULL DEFAULT 'active', custom_rate DOUBLE PRECISION NOT NULL DEFAULT 1.0, custom_provider_url TEXT, custom_provider_key TEXT, api_key TEXT, password TEXT, last_login_at TIMESTAMP, last_ip TEXT, created_at TIMESTAMP NOT NULL DEFAULT NOW())`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS custom_rate DOUBLE PRECISION NOT NULL DEFAULT 1.0`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS custom_provider_url TEXT`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS custom_provider_key TEXT`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS api_key TEXT`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS password TEXT`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS last_ip TEXT`,
      `CREATE TABLE IF NOT EXISTS providers (id SERIAL PRIMARY KEY, name TEXT NOT NULL, api_url TEXT NOT NULL, api_key TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', balance DOUBLE PRECISION NOT NULL DEFAULT 0.0, created_at TIMESTAMP NOT NULL DEFAULT NOW())`,
      `ALTER TABLE providers ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active'`,
      `ALTER TABLE providers ADD COLUMN IF NOT EXISTS balance DOUBLE PRECISION NOT NULL DEFAULT 0.0`,
      `CREATE TABLE IF NOT EXISTS categories (id SERIAL PRIMARY KEY, name TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', sort_order INTEGER NOT NULL DEFAULT 0, icon TEXT, created_at TIMESTAMP NOT NULL DEFAULT NOW())`,
      `ALTER TABLE categories ADD COLUMN IF NOT EXISTS icon TEXT`,
      `CREATE TABLE IF NOT EXISTS services (id SERIAL PRIMARY KEY, category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE, name TEXT NOT NULL, description TEXT, price_per_thousand DOUBLE PRECISION NOT NULL, min_amount INTEGER NOT NULL DEFAULT 10, max_amount INTEGER NOT NULL DEFAULT 10000, status TEXT NOT NULL DEFAULT 'active', provider_id INTEGER REFERENCES providers(id) ON DELETE SET NULL, provider_service_id TEXT, sort_order INTEGER NOT NULL DEFAULT 0, icon TEXT, created_at TIMESTAMP NOT NULL DEFAULT NOW())`,
      `ALTER TABLE services ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0`,
      `ALTER TABLE services ADD COLUMN IF NOT EXISTS icon TEXT`,
      `ALTER TABLE services ADD COLUMN IF NOT EXISTS provider_rate DOUBLE PRECISION`,
      `ALTER TABLE services ADD COLUMN IF NOT EXISTS profit_percent DOUBLE PRECISION`,
      `ALTER TABLE services ADD COLUMN IF NOT EXISTS discount_percent DOUBLE PRECISION NOT NULL DEFAULT 0`,
      `CREATE TABLE IF NOT EXISTS orders (id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, service_id INTEGER REFERENCES services(id) ON DELETE SET NULL, service_name TEXT, provider_name TEXT, link TEXT NOT NULL, quantity INTEGER NOT NULL, charge DOUBLE PRECISION NOT NULL, status TEXT NOT NULL DEFAULT 'pending', start_count INTEGER NOT NULL DEFAULT 0, remains INTEGER NOT NULL DEFAULT 0, provider_order_id TEXT, refill_status TEXT NOT NULL DEFAULT 'none', created_at TIMESTAMP NOT NULL DEFAULT NOW())`,
      `ALTER TABLE orders ADD COLUMN IF NOT EXISTS service_name TEXT`,
      `ALTER TABLE orders ADD COLUMN IF NOT EXISTS provider_name TEXT`,
      `ALTER TABLE orders ADD COLUMN IF NOT EXISTS refill_status TEXT NOT NULL DEFAULT 'none'`,
      `ALTER TABLE orders ALTER COLUMN service_id DROP NOT NULL`,
      `DO $$ DECLARE r RECORD; BEGIN FOR r IN (SELECT con.conname FROM pg_constraint con JOIN pg_class rel ON rel.oid = con.conrelid JOIN pg_attribute att ON att.attrelid = con.conrelid AND att.attnum = ANY(con.conkey) WHERE rel.relname = 'orders' AND con.contype = 'f' AND att.attname = 'service_id' AND con.confdeltype <> 'n') LOOP EXECUTE format('ALTER TABLE orders DROP CONSTRAINT IF EXISTS %I', r.conname); END LOOP; IF NOT EXISTS (SELECT 1 FROM pg_constraint con JOIN pg_class rel ON rel.oid = con.conrelid JOIN pg_attribute att ON att.attrelid = con.conrelid AND att.attnum = ANY(con.conkey) WHERE rel.relname = 'orders' AND con.contype = 'f' AND att.attname = 'service_id' AND con.confdeltype = 'n') THEN ALTER TABLE orders ADD CONSTRAINT orders_service_id_fkey FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE SET NULL; END IF; END $$;`,
      `CREATE TABLE IF NOT EXISTS payments (id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, amount DOUBLE PRECISION NOT NULL, payment_method TEXT NOT NULL, transaction_id TEXT UNIQUE, status TEXT NOT NULL DEFAULT 'pending', created_at TIMESTAMP NOT NULL DEFAULT NOW())`,
      `ALTER TABLE payments ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT 'UPI'`,
      `ALTER TABLE payments ADD COLUMN IF NOT EXISTS transaction_id TEXT`,
      `CREATE TABLE IF NOT EXISTS crypto_transactions (id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, payment_id INTEGER REFERENCES payments(id) ON DELETE SET NULL, order_id TEXT NOT NULL UNIQUE, provider TEXT NOT NULL, provider_payment_id TEXT UNIQUE, fiat_amount DOUBLE PRECISION NOT NULL, fiat_currency TEXT NOT NULL DEFAULT 'INR', usd_amount DOUBLE PRECISION NOT NULL, crypto_amount DOUBLE PRECISION, crypto_currency TEXT NOT NULL DEFAULT 'USDT', network TEXT NOT NULL, pay_address TEXT, payment_url TEXT, qr_code_data TEXT, tx_hash TEXT, status TEXT NOT NULL DEFAULT 'pending', credited INTEGER NOT NULL DEFAULT 0, expires_at TIMESTAMP, last_webhook_payload TEXT, created_at TIMESTAMP NOT NULL DEFAULT NOW(), updated_at TIMESTAMP NOT NULL DEFAULT NOW())`,
      `CREATE TABLE IF NOT EXISTS paytm_transactions (id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, payment_id INTEGER REFERENCES payments(id) ON DELETE SET NULL, order_id TEXT NOT NULL UNIQUE, mid TEXT NOT NULL, amount DOUBLE PRECISION NOT NULL, currency TEXT NOT NULL DEFAULT 'INR', txn_token TEXT, paytm_txn_id TEXT, bank_txn_id TEXT, payment_mode TEXT, payment_url TEXT, qr_code_data TEXT, status TEXT NOT NULL DEFAULT 'pending', resp_code TEXT, resp_msg TEXT, credited INTEGER NOT NULL DEFAULT 0, expires_at TIMESTAMP, last_webhook_payload TEXT, created_at TIMESTAMP NOT NULL DEFAULT NOW(), updated_at TIMESTAMP NOT NULL DEFAULT NOW())`,
      `CREATE TABLE IF NOT EXISTS settings (id SERIAL PRIMARY KEY, key TEXT NOT NULL UNIQUE, value TEXT NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT NOW(), updated_at TIMESTAMP NOT NULL DEFAULT NOW())`,
      `CREATE TABLE IF NOT EXISTS affiliates (id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE, referral_code TEXT NOT NULL UNIQUE, earnings DOUBLE PRECISION NOT NULL DEFAULT 0.0, visits INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMP NOT NULL DEFAULT NOW())`,
      `CREATE TABLE IF NOT EXISTS referrals (id SERIAL PRIMARY KEY, affiliate_id INTEGER NOT NULL REFERENCES affiliates(id) ON DELETE CASCADE, referred_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, created_at TIMESTAMP NOT NULL DEFAULT NOW())`,
      `CREATE TABLE IF NOT EXISTS user_rewards (id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE, reward_points INTEGER NOT NULL DEFAULT 0, total_points_earned INTEGER NOT NULL DEFAULT 0, total_points_redeemed INTEGER NOT NULL DEFAULT 0, total_cashback_earned DOUBLE PRECISION NOT NULL DEFAULT 0.0, updated_at TIMESTAMP NOT NULL DEFAULT NOW())`,
      `CREATE TABLE IF NOT EXISTS reward_transactions (id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, type TEXT NOT NULL, amount DOUBLE PRECISION NOT NULL DEFAULT 0.0, points INTEGER NOT NULL DEFAULT 0, reference_key TEXT UNIQUE, description TEXT NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT NOW())`,
      `CREATE INDEX IF NOT EXISTS idx_users_email ON users (email)`,
      `CREATE INDEX IF NOT EXISTS idx_users_uid ON users (uid)`,
      `CREATE INDEX IF NOT EXISTS idx_orders_user_created ON orders (user_id, created_at DESC)`,
      `CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status)`,
      `CREATE INDEX IF NOT EXISTS idx_payments_user_created ON payments (user_id, created_at DESC)`,
      `CREATE INDEX IF NOT EXISTS idx_services_status_sort ON services (status, sort_order, id)`,
      `CREATE INDEX IF NOT EXISTS idx_categories_status_sort ON categories (status, sort_order, id)`,
      `CREATE INDEX IF NOT EXISTS idx_favorite_services_user ON favorite_services (user_id)`,
      `CREATE INDEX IF NOT EXISTS idx_referrals_affiliate ON referrals (affiliate_id)`,
      `CREATE INDEX IF NOT EXISTS idx_referrals_referred_user ON referrals (referred_user_id)`,
      `CREATE INDEX IF NOT EXISTS idx_reward_tx_user_created ON reward_transactions (user_id, created_at DESC)`,
    ];

    try {
      for (const stmt of statements) {
        await rawQueryFn(stmt).catch(() => {});
      }
      schemaMigrated = true;
    } catch (err: any) {
      console.warn('[DB Schema] Auto-migration notice:', err?.message || err);
    } finally {
      schemaMigrationPromise = null;
    }
  })();

  return schemaMigrationPromise;
}

// Function to create a connection pool supporting Cloud SQL (SQL_*), DATABASE_URL, or in-memory fallback
export const createPool = () => {
  // If no external database credentials provided, return lightweight in-memory pool immediately
  if (!isDatabaseConfigured) {
    dbRuntimeStatus.mode = 'memory';
    console.log('[DB Pool] No external DATABASE_URL or Cloud SQL credentials configured. Operating with in-memory database store.');
    const mockPool: any = {
      query: async (queryConfig: any, values?: any[]) => {
        const text = typeof queryConfig === 'string' ? queryConfig : queryConfig.text;
        const params = typeof queryConfig === 'string' ? (values || []) : (queryConfig.values || values || []);
        const isArrayMode = typeof queryConfig === 'object' && queryConfig.rowMode === 'array';
        return executeInMemoryQuery(text, params, isArrayMode);
      },
      connect: async () => {
        return {
          query: async (queryConfig: any, values?: any[]) => {
            const text = typeof queryConfig === 'string' ? queryConfig : queryConfig.text;
            const params = typeof queryConfig === 'string' ? (values || []) : (queryConfig.values || values || []);
            const isArrayMode = typeof queryConfig === 'object' && queryConfig.rowMode === 'array';
            return executeInMemoryQuery(text, params, isArrayMode);
          },
          release: () => {},
          on: () => {},
          removeListener: () => {},
        };
      },
      on: () => {},
      end: async () => {},
    };
    return mockPool;
  }

  const isServerless = Boolean(process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME);
  const poolMax = Math.max(1, parseInt(process.env.PG_POOL_MAX || (isServerless ? '1' : '10'), 10) || (isServerless ? 1 : 10));
  const idleTimeoutMs = isServerless ? 5000 : 30000;

  // 1. Cloud SQL or explicit SQL_HOST/SQL_USER
  if (process.env.SQL_HOST && (process.env.SQL_USER || process.env.SQL_ADMIN_USER)) {
    dbRuntimeStatus.mode = 'cloudsql';
    const user = process.env.SQL_USER || process.env.SQL_ADMIN_USER || 'ai_studio_app_user';
    const password = process.env.SQL_PASSWORD || process.env.SQL_ADMIN_PASSWORD || '';
    const host = process.env.SQL_HOST;
    const database = process.env.SQL_DB_NAME || 'cloud_sql_development_database';
    const isSocket = host.startsWith('/');

    const realPool = new Pool({
      host,
      port: parseInt(process.env.SQL_PORT || '5432', 10),
      user,
      password,
      database,
      ssl: isSocket || process.env.SQL_SSL === 'false' ? false : (process.env.SQL_SSL === 'true' ? { rejectUnauthorized: false } : false),
      connectionTimeoutMillis: 10000,
      max: poolMax,
      idleTimeoutMillis: idleTimeoutMs,
      allowExitOnIdle: isServerless,
      ...(isServerless ? {} : { keepAlive: true, keepAliveInitialDelayMillis: 10000 }),
    });
    wrapPoolWithInMemoryFallback(realPool);
    return realPool;
  }

  // 2. DATABASE_URL / POSTGRES_URL
  const rawUrl = getRawDatabaseUrl();
  const connectionString = normalizeDatabaseUrl(rawUrl);

  if (connectionString) {
    dbRuntimeStatus.mode = 'postgres';
    const isLocalhost = connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
    const disableSsl = connectionString.includes('sslmode=disable');
    const realPool = new Pool({
      connectionString,
      ssl: isLocalhost || disableSsl ? false : { rejectUnauthorized: false },
      connectionTimeoutMillis: 10000,
      max: poolMax,
      idleTimeoutMillis: idleTimeoutMs,
      allowExitOnIdle: isServerless,
    });
    wrapPoolWithInMemoryFallback(realPool);
    return realPool;
  }

  // Fallback to local pool wrapped with in-memory fallback
  dbRuntimeStatus.mode = 'postgres';
  const realPool = new Pool({
    host: process.env.SQL_HOST || 'localhost',
    port: parseInt(process.env.SQL_PORT || '5432', 10),
    user: process.env.SQL_USER || process.env.SQL_ADMIN_USER || 'postgres',
    password: process.env.SQL_PASSWORD || process.env.SQL_ADMIN_PASSWORD || '',
    database: process.env.SQL_DB_NAME || 'youthsmm',
    ssl: process.env.SQL_SSL === 'true' ? { rejectUnauthorized: false } : false,
    connectionTimeoutMillis: 10000,
    max: isServerless ? 1 : 5,
    idleTimeoutMillis: idleTimeoutMs,
    allowExitOnIdle: isServerless,
  });
  wrapPoolWithInMemoryFallback(realPool);
  return realPool;
};

// Intercept pool queries so schema drift auto-heals and unreachable DBs fall back cleanly
function wrapPoolWithInMemoryFallback(poolInstance: any) {
  poolInstance.on('error', (err: any) => {
    dbRuntimeStatus.lastError = err?.message || String(err);
    if (!dbOfflineWarned) {
      dbOfflineWarned = true;
      console.warn('[DB Pool] External database connection event note:', err?.message || err);
    }
  });

  const originalQuery = poolInstance.query.bind(poolInstance);
  poolInstance.query = (async function (this: any, ...args: any[]) {
    try {
      const result = await originalQuery(...args);
      if (dbRuntimeStatus.mode === 'fallback') {
        dbRuntimeStatus.mode = 'postgres';
        dbRuntimeStatus.lastError = null;
      }
      return result;
    } catch (err: any) {
      // Auto-heal missing column / missing table after code updates
      if ((err?.code === '42703' || err?.code === '42P01') && !schemaMigrated) {
        console.warn(`[DB Schema] Detected missing table/column (${err?.message}). Running auto-migration and retrying query...`);
        await ensureSchemaReady((stmt) => originalQuery(stmt));
        return await originalQuery(...args);
      }

      const isConnectionError =
        err?.code === 'ECONNREFUSED' ||
        err?.code === 'ENOTFOUND' ||
        err?.code === 'ETIMEDOUT' ||
        err?.code === '28P01' ||
        err?.message?.includes('ECONNREFUSED') ||
        err?.message?.includes('Connection terminated unexpectedly') ||
        err?.message?.includes('Client has encountered a connection error');

      if (isConnectionError) {
        dbRuntimeStatus.mode = 'fallback';
        dbRuntimeStatus.lastError = err?.message || String(err);
        if (!dbOfflineWarned) {
          dbOfflineWarned = true;
          console.warn(`[DB Pool] Database is unreachable (${err?.code || err?.message}). Seamlessly serving request via in-memory database store.`);
        }
        const queryConfig = args[0];
        const values = args[1];
        const text = typeof queryConfig === 'string' ? queryConfig : queryConfig.text;
        const params = typeof queryConfig === 'string' ? (values || []) : (queryConfig.values || values || []);
        const isArrayMode = typeof queryConfig === 'object' && queryConfig.rowMode === 'array';
        return executeInMemoryQuery(text, params, isArrayMode);
      }
      throw err;
    }
  } as any);

  const originalConnect = poolInstance.connect.bind(poolInstance);
  poolInstance.connect = (async function (this: any, ...args: any[]) {
    try {
      return await originalConnect(...args);
    } catch (err: any) {
      const isConnectionError =
        err?.code === 'ECONNREFUSED' ||
        err?.code === 'ENOTFOUND' ||
        err?.code === 'ETIMEDOUT' ||
        err?.message?.includes('ECONNREFUSED');

      if (isConnectionError) {
        dbRuntimeStatus.mode = 'fallback';
        dbRuntimeStatus.lastError = err?.message || String(err);
        if (!dbOfflineWarned) {
          dbOfflineWarned = true;
          console.warn(`[DB Pool] Database connection refused. Using in-memory client session.`);
        }
        return {
          query: poolInstance.query,
          release: () => {},
          on: () => {},
          removeListener: () => {},
        };
      }
      throw err;
    }
  } as any);
}

// Global singleton pool & Drizzle instance per serverless container / Node process
const globalForDb = globalThis as unknown as {
  __youthsmmPgPool?: any;
  __youthsmmDrizzleDb?: ReturnType<typeof drizzle<typeof schema>>;
};

const isServerlessEnv = Boolean(process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME);
const pool = globalForDb.__youthsmmPgPool ?? createPool();
if (!globalForDb.__youthsmmPgPool) {
  globalForDb.__youthsmmPgPool = pool;
  // Run non-blocking schema check only on long-lived servers to avoid extra cold-start connections in serverless
  if (isDatabaseConfigured && !isServerlessEnv) {
    ensureSchemaReady((stmt) => pool.query(stmt)).catch(() => {});
  }
}

// Initialize Drizzle with the single shared pool and schema
export const db = globalForDb.__youthsmmDrizzleDb ?? drizzle(pool, { schema });
if (!globalForDb.__youthsmmDrizzleDb) {
  globalForDb.__youthsmmDrizzleDb = db;
}
