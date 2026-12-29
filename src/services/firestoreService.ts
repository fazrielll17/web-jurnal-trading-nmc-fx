import { User } from 'firebase/auth';
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AccountCurrency,
  isAdminEmail,
  AdminAccountRow,
  AdminMemberRow,
  ApprovalStatus,
  DisplayCurrency,
  TradeEntry,
  TradeFormInput,
  TradingAccount,
  TradingAccountInput,
  TradingStyle,
  UserProfile,
} from '../types/trading';
import { computeTradeMetrics, sanitizePair } from '../utils/calculations';

function clampNum(val: number, min: number, max: number, fallback = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const uid = user.uid;
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || 'Trader NMC FX')
      .trim()
      .slice(0, 80);
    const email = (user.email || 'member@nmcfx.local').trim().slice(0, 160);
    const photoURL = user.photoURL ? user.photoURL.slice(0, 500) : undefined;

    const isInitialAdmin = Boolean(user.emailVerified) && isAdminEmail(user.email);

    const payload: Record<string, unknown> = {
      uid,
      displayName: displayName || 'Trader NMC FX',
      email,
      startingBalance: 0,
      monthlyTarget: 0,
      maxDailyLossPct: 3,
      tradingStyle: 'Intraday' as TradingStyle,
      displayCurrency: 'USD' as DisplayCurrency,
      usdToIdrRate: 16200,
      approvalStatus: (isInitialAdmin ? 'approved' : 'pending') as ApprovalStatus,
      tradingId: '',
      brokerName: '',
      approvalNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (photoURL) {
      payload.photoURL = photoURL;
    }

    await setDoc(ref, payload);
    const created = await getDoc(ref);
    return created.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName: string;
    startingBalance: number;
    monthlyTarget: number;
    maxDailyLossPct: number;
    tradingStyle: TradingStyle;
    displayCurrency: DisplayCurrency;
    usdToIdrRate: number;
  },
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    await updateDoc(ref, {
      displayName: (updates.displayName.trim() || 'Trader NMC FX').slice(0, 80),
      startingBalance: clampNum(updates.startingBalance, 0, 100000000000, 0),
      monthlyTarget: clampNum(updates.monthlyTarget, 0, 100000000000, 0),
      maxDailyLossPct: clampNum(updates.maxDailyLossPct, 0.1, 100, 3),
      tradingStyle: updates.tradingStyle,
      displayCurrency: updates.displayCurrency,
      usdToIdrRate: clampNum(updates.usdToIdrRate, 1000, 100000, 16200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -----------------------------------------------------------------------------
// Trading Accounts CRUD (1 Member = Many Trading Accounts)
// -----------------------------------------------------------------------------
export async function ensureDefaultAccount(
  uid: string,
  profile: UserProfile,
): Promise<TradingAccount> {
  const colPath = `users/${uid}/accounts`;
  try {
    const existingQ = query(
      collection(db, colPath),
      where('ownerId', '==', uid),
      limit(1),
    );
    const existingSnap = await getDocs(existingQ);
    if (!existingSnap.empty) {
      const first = existingSnap.docs[0];
      return { id: first.id, ...(first.data() as Omit<TradingAccount, 'id'>) };
    }

    const defaultId = 'default-account';
    const ref = doc(db, colPath, defaultId);
    const payload: Record<string, unknown> = {
      ownerId: uid,
      name: 'Akun Utama',
      broker: (profile.brokerName || '').trim().slice(0, 60),
      accountNumber: (profile.tradingId || '').trim().slice(0, 40),
      currency: (profile.displayCurrency || 'USD') as AccountCurrency,
      startingBalance: clampNum(profile.startingBalance, 0, 100000000000, 0),
      monthlyTarget: clampNum(profile.monthlyTarget, 0, 100000000000, 0),
      maxDailyLossPct: clampNum(profile.maxDailyLossPct, 0.1, 100, 3),
      tradingStyle: profile.tradingStyle || ('Intraday' as TradingStyle),
      notes: '',
      approvalStatus: (isAdminEmail(profile.email) ? 'approved' : 'pending') as ApprovalStatus,
      approvalNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (isAdminEmail(profile.email)) {
      payload.approvedAt = serverTimestamp();
    }
    await setDoc(ref, payload);
    const created = await getDoc(ref);
    return { id: created.id, ...(created.data() as Omit<TradingAccount, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, colPath);
  }
}

export async function createTradingAccount(
  uid: string,
  input: TradingAccountInput,
  isAdminUser = false,
): Promise<string> {
  const accountId = makeDocId('acc');
  const path = `users/${uid}/accounts/${accountId}`;
  const ref = doc(db, 'users', uid, 'accounts', accountId);

  try {
    const payload: Record<string, unknown> = {
      ownerId: uid,
      name: (input.name.trim() || 'Akun Trading Baru').slice(0, 60),
      broker: (input.broker || '').trim().slice(0, 60),
      accountNumber: (input.accountNumber || '').trim().slice(0, 40),
      currency: input.currency,
      startingBalance: clampNum(input.startingBalance, 0, 100000000000, 0),
      monthlyTarget: clampNum(input.monthlyTarget, 0, 100000000000, 0),
      maxDailyLossPct: clampNum(input.maxDailyLossPct, 0.1, 100, 3),
      tradingStyle: input.tradingStyle,
      notes: (input.notes || '').trim().slice(0, 300),
      approvalStatus: (isAdminUser ? 'approved' : 'pending') as ApprovalStatus,
      approvalNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (isAdminUser) {
      payload.approvedAt = serverTimestamp();
    }
    await setDoc(ref, payload);
    return accountId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTradingAccount(
  uid: string,
  accountId: string,
  input: TradingAccountInput,
  resubmitForApproval = false,
): Promise<void> {
  const path = `users/${uid}/accounts/${accountId}`;
  const ref = doc(db, 'users', uid, 'accounts', accountId);

  try {
    const payload: Record<string, unknown> = {
      name: (input.name.trim() || 'Akun Trading').slice(0, 60),
      broker: (input.broker || '').trim().slice(0, 60),
      accountNumber: (input.accountNumber || '').trim().slice(0, 40),
      currency: input.currency,
      startingBalance: clampNum(input.startingBalance, 0, 100000000000, 0),
      monthlyTarget: clampNum(input.monthlyTarget, 0, 100000000000, 0),
      maxDailyLossPct: clampNum(input.maxDailyLossPct, 0.1, 100, 3),
      tradingStyle: input.tradingStyle,
      notes: (input.notes || '').trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    };
    if (resubmitForApproval) {
      payload.approvalStatus = 'pending' as ApprovalStatus;
    }
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTradingAccount(
  uid: string,
  accountId: string,
): Promise<void> {
  const path = `users/${uid}/accounts/${accountId}`;
  const ref = doc(db, 'users', uid, 'accounts', accountId);

  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Trade Entries CRUD
// -----------------------------------------------------------------------------
function buildTradePayload(
  uid: string,
  input: TradeFormInput,
  accountCurrency: AccountCurrency = 'USD',
  usdToIdrRate = 16200,
) {
  const pair = sanitizePair(input.pair) || 'EURUSD';
  const safePair = pair.length >= 3 ? pair : 'EURUSD';
  const lotSize = clampNum(input.lotSize, 0.01, 1000, 0.01);
  const entryPrice = clampNum(input.entryPrice, 0.00001, 10000000, 1);
  const exitPrice = clampNum(input.exitPrice, 0, 10000000, 0);
  const stopLoss = clampNum(input.stopLoss, 0, 10000000, 0);
  const takeProfit = clampNum(input.takeProfit, 0, 10000000, 0);
  const commission = clampNum(input.commission, 0, 1000000000, 0);
  const swap = clampNum(input.swap, -1000000000, 1000000000, 0);
  const manualGrossPnl = clampNum(input.manualGrossPnl, -100000000000, 100000000000, 0);
  const useManualPnl = Boolean(input.useManualPnl);

  const metrics = computeTradeMetrics(
    {
      pair: safePair,
      direction: input.direction,
      lotSize,
      entryPrice,
      exitPrice,
      stopLoss,
      commission,
      swap,
      useManualPnl,
      manualGrossPnl,
    },
    accountCurrency,
    usdToIdrRate,
  );

  const datePattern = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
  const tradeDate = datePattern.test(input.tradeDate)
    ? input.tradeDate
    : new Date().toISOString().slice(0, 10);

  const payload: Record<string, unknown> = {
    ownerId: uid,
    pair: safePair,
    direction: input.direction,
    lotSize,
    entryPrice,
    exitPrice,
    stopLoss,
    takeProfit,
    commission,
    swap,
    useManualPnl,
    manualGrossPnl,
    pips: metrics.pips,
    grossPnl: metrics.grossPnl,
    netPnl: metrics.netPnl,
    rrRatio: metrics.rrRatio,
    outcome: metrics.outcome,
    session: input.session,
    strategy: (input.strategy.trim() || 'Lainnya').slice(0, 60),
    emotion: input.emotion,
    tradeDate,
    notes: (input.notes || '').trim().slice(0, 1000),
    hasImage: Boolean(input.hasImage),
  };

  if (input.accountId && /^[a-zA-Z0-9_\-]+$/.test(input.accountId)) {
    payload.accountId = input.accountId.slice(0, 128);
  }

  return payload;
}

export async function createTrade(
  uid: string,
  input: TradeFormInput,
  accountCurrency: AccountCurrency = 'USD',
  usdToIdrRate = 16200,
): Promise<string> {
  const tradeId = makeDocId('trd');
  const path = `users/${uid}/trades/${tradeId}`;
  const ref = doc(db, 'users', uid, 'trades', tradeId);
  const payload = buildTradePayload(uid, input, accountCurrency, usdToIdrRate);

  try {
    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return tradeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTrade(
  uid: string,
  tradeId: string,
  input: TradeFormInput,
  accountCurrency: AccountCurrency = 'USD',
  usdToIdrRate = 16200,
): Promise<void> {
  const path = `users/${uid}/trades/${tradeId}`;
  const ref = doc(db, 'users', uid, 'trades', tradeId);
  const payload = buildTradePayload(uid, input, accountCurrency, usdToIdrRate);

  try {
    const { ownerId: _ignoredOwner, ...updatable } = payload;
    await updateDoc(ref, {
      ...updatable,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTrade(uid: string, tradeId: string): Promise<void> {
  const path = `users/${uid}/trades/${tradeId}`;
  const ref = doc(db, 'users', uid, 'trades', tradeId);
  const imgRef = doc(db, 'users', uid, 'tradeImages', tradeId);

  try {
    await deleteDoc(ref);
    try {
      await deleteDoc(imgRef);
    } catch {
      // ignore when trade has no attached analysis image
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function getTradeImage(
  uid: string,
  tradeId: string,
): Promise<string | null> {
  const path = `users/${uid}/tradeImages/${tradeId}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'tradeImages', tradeId));
    if (!snap.exists()) return null;
    const data = snap.data() as { imageData?: string };
    return typeof data.imageData === 'string' ? data.imageData : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveTradeImage(
  uid: string,
  tradeId: string,
  imageData: string,
): Promise<void> {
  const path = `users/${uid}/tradeImages/${tradeId}`;
  const ref = doc(db, 'users', uid, 'tradeImages', tradeId);
  try {
    await setDoc(ref, {
      ownerId: uid,
      tradeId,
      imageData: imageData.trim(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTradeImage(
  uid: string,
  tradeId: string,
): Promise<void> {
  const path = `users/${uid}/tradeImages/${tradeId}`;
  const ref = doc(db, 'users', uid, 'tradeImages', tradeId);
  try {
    await deleteDoc(ref);
  } catch {
    // ignore missing doc
  }
}

function daysAgoISO(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

/**
 * Explicitly triggered by the member via button click — seeds 8 realistic NMC FX sample trades
 * attached to the currently active trading account and computed in its native currency.
 */
export async function seedSampleTrades(
  uid: string,
  accountId: string,
  accountCurrency: AccountCurrency = 'USD',
  usdToIdrRate = 16200,
): Promise<number> {
  const path = `users/${uid}/trades`;
  const samples: TradeFormInput[] = [
    {
      accountId,
      pair: 'XAUUSD',
      direction: 'BUY',
      lotSize: 0.1,
      entryPrice: 2638.4,
      exitPrice: 2652.9,
      stopLoss: 2632.0,
      takeProfit: 2654.0,
      commission: 0,
      swap: 0,
      useManualPnl: false,
      manualGrossPnl: 0,
      session: 'London',
      strategy: 'SMC Order Block',
      emotion: 'Disiplin',
      tradeDate: daysAgoISO(12),
      notes: 'Sweep liquidity di low Asia lalu konfirmasi CHoCH M5 di demand H1.',
    },
    {
      accountId,
      pair: 'EURUSD',
      direction: 'SELL',
      lotSize: 0.2,
      entryPrice: 1.0875,
      exitPrice: 1.0832,
      stopLoss: 1.0895,
      takeProfit: 1.083,
      commission: 0,
      swap: 0,
      useManualPnl: false,
      manualGrossPnl: 0,
      session: 'Overlap',
      strategy: 'Break & Retest',
      emotion: 'Tenang',
      tradeDate: daysAgoISO(10),
      notes: 'Rejection kuat pada supply H4, eksekusi sesuai trading plan NMC FX.',
    },
    {
      accountId,
      pair: 'GBPJPY',
      direction: 'BUY',
      lotSize: 0.15,
      entryPrice: 193.4,
      exitPrice: 192.95,
      stopLoss: 192.95,
      takeProfit: 194.4,
      commission: 0,
      swap: 0,
      useManualPnl: false,
      manualGrossPnl: 0,
      session: 'London',
      strategy: 'Trend Continuation',
      emotion: 'FOMO',
      tradeDate: daysAgoISO(8),
      notes: 'Entry terlalu cepat sebelum candle H1 tutup. Kena SL wajar, bahan evaluasi.',
    },
    {
      accountId,
      pair: 'XAUUSD',
      direction: 'SELL',
      lotSize: 0.1,
      entryPrice: 2664.2,
      exitPrice: 2648.6,
      stopLoss: 2670.5,
      takeProfit: 2648.0,
      commission: 0,
      swap: 0,
      useManualPnl: false,
      manualGrossPnl: 0,
      session: 'New York',
      strategy: 'Liquidity Sweep',
      emotion: 'Disiplin',
      tradeDate: daysAgoISO(6),
      notes: 'BSL diambil saat rilis berita US, harga drop impulsif ke target TP.',
    },
    {
      accountId,
      pair: 'GBPUSD',
      direction: 'BUY',
      lotSize: 0.2,
      entryPrice: 1.2642,
      exitPrice: 1.2686,
      stopLoss: 1.262,
      takeProfit: 1.269,
      commission: 0,
      swap: 0,
      useManualPnl: false,
      manualGrossPnl: 0,
      session: 'London',
      strategy: 'Supply & Demand',
      emotion: 'Tenang',
      tradeDate: daysAgoISO(5),
      notes: 'Rebound bersih di area demand fresh H1 dengan konfirmasi engulfing.',
    },
    {
      accountId,
      pair: 'USDJPY',
      direction: 'BUY',
      lotSize: 0.2,
      entryPrice: 152.8,
      exitPrice: 152.42,
      stopLoss: 152.42,
      takeProfit: 153.6,
      commission: 0,
      swap: 0,
      useManualPnl: false,
      manualGrossPnl: 0,
      session: 'Asia',
      strategy: 'Scalping M5',
      emotion: 'Ragu-ragu',
      tradeDate: daysAgoISO(3),
      notes: 'Sesi Asia volatilitas rendah dan arah kurang jelas. Hindari overtrade pagi.',
    },
    {
      accountId,
      pair: 'EURUSD',
      direction: 'BUY',
      lotSize: 0.2,
      entryPrice: 1.0815,
      exitPrice: 1.0815,
      stopLoss: 1.0792,
      takeProfit: 1.0865,
      commission: 0,
      swap: 0,
      useManualPnl: false,
      manualGrossPnl: 0,
      session: 'Overlap',
      strategy: 'Fibonacci Pullback',
      emotion: 'Disiplin',
      tradeDate: daysAgoISO(2),
      notes: 'Sudah naik 1R lalu SL digeser ke BEP karena momentum melambat.',
    },
    {
      accountId,
      pair: 'XAUUSD',
      direction: 'BUY',
      lotSize: 0.12,
      entryPrice: 2650.0,
      exitPrice: 2663.5,
      stopLoss: 2644.0,
      takeProfit: 2665.0,
      commission: 0,
      swap: 0,
      useManualPnl: false,
      manualGrossPnl: 0,
      session: 'New York',
      strategy: 'SMC Order Block',
      emotion: 'Disiplin',
      tradeDate: daysAgoISO(1),
      notes: 'FVG + Order Block alignment sempurna dengan tren bullish HTF.',
    },
  ];

  try {
    const batch = writeBatch(db);
    samples.forEach((sample, idx) => {
      const id = `sample-${Date.now()}-${idx}`;
      const ref = doc(collection(db, 'users', uid, 'trades'), id);
      const payload = buildTradePayload(uid, sample, accountCurrency, usdToIdrRate);
      batch.set(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    return samples.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export type SortableTrade = TradeEntry;

// -----------------------------------------------------------------------------
// Admin Mode: Read-only directory of members, trading IDs, and brokers
// Strictly gated by Firestore Security Rules (isAdmin())
// -----------------------------------------------------------------------------
export async function checkIsAdminDoc(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export interface StoredAdminLock {
  uid: string;
  saltHex: string;
  hashHex: string;
  iterations: number;
}

export async function getAdminLockSetting(
  adminUid: string,
): Promise<StoredAdminLock | null> {
  const path = `adminSettings/${adminUid}`;
  try {
    const snap = await getDoc(doc(db, 'adminSettings', adminUid));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<StoredAdminLock>;
    if (!data.saltHex || !data.hashHex || typeof data.iterations !== 'number') {
      return null;
    }
    return {
      uid: adminUid,
      saltHex: data.saltHex,
      hashHex: data.hashHex,
      iterations: data.iterations,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveAdminLockSetting(
  adminUid: string,
  payload: { saltHex: string; hashHex: string; iterations: number },
  isCreate: boolean,
): Promise<void> {
  const path = `adminSettings/${adminUid}`;
  const ref = doc(db, 'adminSettings', adminUid);
  try {
    if (isCreate) {
      await setDoc(ref, {
        uid: adminUid,
        saltHex: payload.saltHex,
        hashHex: payload.hashHex,
        iterations: payload.iterations,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        saltHex: payload.saltHex,
        hashHex: payload.hashHex,
        iterations: payload.iterations,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isCreate ? OperationType.CREATE : OperationType.UPDATE,
      path,
    );
  }
}

export async function submitMemberVerification(
  uid: string,
  tradingId: string,
  brokerName: string,
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    await updateDoc(ref, {
      tradingId: tradingId.trim().slice(0, 40),
      brokerName: brokerName.trim().slice(0, 60),
      approvalStatus: 'pending' as ApprovalStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMemberApprovalStatus(
  targetUid: string,
  status: ApprovalStatus,
  note = '',
): Promise<void> {
  const path = `users/${targetUid}`;
  const ref = doc(db, 'users', targetUid);

  try {
    const payload: Record<string, unknown> = {
      approvalStatus: status,
      approvalNote: note.trim().slice(0, 200),
      updatedAt: serverTimestamp(),
    };
    if (status === 'approved') {
      payload.approvedAt = serverTimestamp();
    }
    await updateDoc(ref, payload);

    // When a member is approved, also auto-approve their initial default-account if it exists and is pending
    if (status === 'approved') {
      const defaultAccRef = doc(db, 'users', targetUid, 'accounts', 'default-account');
      const defaultAccSnap = await getDoc(defaultAccRef);
      if (defaultAccSnap.exists()) {
        const accData = defaultAccSnap.data() as Partial<TradingAccount>;
        if (accData.approvalStatus === 'pending') {
          await updateDoc(defaultAccRef, {
            approvalStatus: 'approved' as ApprovalStatus,
            approvalNote: '',
            approvedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateAccountApprovalStatus(
  ownerId: string,
  accountId: string,
  status: ApprovalStatus,
  note = '',
): Promise<void> {
  const path = `users/${ownerId}/accounts/${accountId}`;
  const ref = doc(db, 'users', ownerId, 'accounts', accountId);

  try {
    const payload: Record<string, unknown> = {
      approvalStatus: status,
      approvalNote: note.trim().slice(0, 200),
      updatedAt: serverTimestamp(),
    };
    if (status === 'approved') {
      payload.approvedAt = serverTimestamp();
    }
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAdminDirectory(): Promise<{
  totalMembers: number;
  members: AdminMemberRow[];
  rows: AdminAccountRow[];
}> {
  try {
    const [usersSnap, accountsSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(200))),
      getDocs(query(collectionGroup(db, 'accounts'), limit(250))),
    ]);

    const userMap = new Map<string, { displayName: string; email: string }>();
    const accountCounts = new Map<string, number>();

    const rows: AdminAccountRow[] = [];
    accountsSnap.forEach((d) => {
      const acc = d.data() as Partial<TradingAccount>;
      const ownerId = acc.ownerId || '';
      if (ownerId) {
        accountCounts.set(ownerId, (accountCounts.get(ownerId) || 0) + 1);
      }
      const rawAccStatus = acc.approvalStatus;
      const accApprovalStatus: ApprovalStatus =
        rawAccStatus === 'approved' || rawAccStatus === 'rejected' || rawAccStatus === 'pending'
          ? rawAccStatus
          : 'approved';
      rows.push({
        accountId: d.id,
        ownerId,
        memberName: 'Member NMC FX',
        memberEmail: '-',
        accountName: acc.name || 'Akun Trading',
        accountNumber: (acc.accountNumber || '').trim(),
        broker: (acc.broker || '').trim(),
        currency: (acc.currency || 'USD') as AccountCurrency,
        tradingStyle: (acc.tradingStyle || 'Intraday') as TradingStyle,
        startingBalance: Number(acc.startingBalance) || 0,
        notes: (acc.notes || '').trim(),
        approvalStatus: accApprovalStatus,
        approvalNote: (acc.approvalNote || '').trim(),
      });
    });

    const members: AdminMemberRow[] = [];
    usersSnap.forEach((d) => {
      const data = d.data() as Partial<UserProfile>;
      const displayName = (data.displayName || 'Member NMC FX').trim();
      const email = (data.email || '-').trim();
      userMap.set(d.id, { displayName, email });

      // Fallback tradingId/broker from member's first account if profile fields are blank
      const firstAcc = rows.find((r) => r.ownerId === d.id && (r.accountNumber || r.broker));
      const isBootstrapAdmin = isAdminEmail(email);
      const rawStatus = data.approvalStatus;
      const approvalStatus: ApprovalStatus = isBootstrapAdmin
        ? 'approved'
        : rawStatus === 'approved' || rawStatus === 'rejected' || rawStatus === 'pending'
          ? rawStatus
          : 'pending';

      members.push({
        uid: d.id,
        displayName,
        email,
        approvalStatus,
        tradingId: (data.tradingId || firstAcc?.accountNumber || '').trim(),
        brokerName: (data.brokerName || firstAcc?.broker || '').trim(),
        approvalNote: (data.approvalNote || '').trim(),
        accountCount: accountCounts.get(d.id) || 0,
        createdAtMillis: data.createdAt?.toMillis?.() ?? 0,
      });
    });

    // Hydrate owner display name/email onto account rows
    rows.forEach((r) => {
      const info = userMap.get(r.ownerId);
      if (info) {
        r.memberName = info.displayName;
        r.memberEmail = info.email;
      }
    });

    const statusOrder: Record<ApprovalStatus, number> = {
      pending: 0,
      rejected: 1,
      approved: 2,
    };
    members.sort((a, b) => {
      const diff = statusOrder[a.approvalStatus] - statusOrder[b.approvalStatus];
      if (diff !== 0) return diff;
      return b.createdAtMillis - a.createdAtMillis;
    });

    rows.sort((a, b) => {
      const statusDiff = statusOrder[a.approvalStatus] - statusOrder[b.approvalStatus];
      if (statusDiff !== 0) return statusDiff;
      const byName = a.memberName.localeCompare(b.memberName);
      if (byName !== 0) return byName;
      return a.accountName.localeCompare(b.accountName);
    });

    return {
      totalMembers: Math.max(
        userMap.size,
        new Set(rows.map((r) => r.ownerId).filter(Boolean)).size,
      ),
      members,
      rows,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin-directory');
  }
}

export async function adminDeleteTradingAccount(
  ownerId: string,
  accountId: string,
): Promise<void> {
  const path = `users/${ownerId}/accounts/${accountId}`;
  try {
    await deleteDoc(doc(db, 'users', ownerId, 'accounts', accountId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminDeleteMember(targetUid: string): Promise<number> {
  const userPath = `users/${targetUid}`;
  try {
    const accountsSnap = await getDocs(
      query(collection(db, 'users', targetUid, 'accounts'), limit(100)),
    );
    const batch = writeBatch(db);
    accountsSnap.forEach((accDoc) => {
      batch.delete(accDoc.ref);
    });
    batch.delete(doc(db, 'users', targetUid));
    await batch.commit();
    return accountsSnap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, userPath);
  }
}
