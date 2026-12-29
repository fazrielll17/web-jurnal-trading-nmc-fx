import { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  Activity,
  BarChart3,
  BookOpen,
  Calculator,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  Settings,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  checkIsAdminDoc,
  createTrade,
  createTradingAccount,
  deleteTrade,
  deleteTradeImage,
  deleteTradingAccount,
  ensureDefaultAccount,
  ensureUserProfile,
  saveTradeImage,
  seedSampleTrades,
  submitMemberVerification,
  updateTrade,
  updateTradingAccount,
  updateUserProfile,
} from './services/firestoreService';
import {
  AccountCurrency,
  ActiveTab,
  isAdminEmail,
  BRAND_ASSETS,
  DisplayCurrency,
  TradeEntry,
  TradeFormInput,
  TradingAccount,
  TradingAccountInput,
  TradingStyle,
  UserProfile,
} from './types/trading';
import {
  buildBreakdown,
  buildEquityCurve,
  calculateDashboardStats,
  formatMoney,
} from './utils/calculations';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { OverviewTab } from './components/OverviewTab';
import { JournalTab } from './components/JournalTab';
import { AnalyticsTab } from './components/AnalyticsTab';
import { ProbabilityTab } from './components/ProbabilityTab';
import { CalculatorTab } from './components/CalculatorTab';
import { SettingsTab } from './components/SettingsTab';
import { AdminLockGate } from './components/AdminLockGate';
import { PendingApprovalScreen } from './components/PendingApprovalScreen';
import { TradeImageAction, TradeModal } from './components/TradeModal';
import { AccountModal } from './components/AccountModal';

const NAV_ITEMS: { id: ActiveTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'journal', label: 'Log Jurnal', icon: BookOpen },
  { id: 'analytics', label: 'Analitik', icon: BarChart3 },
  { id: 'probability', label: 'Probabilitas', icon: Activity },
  { id: 'calculator', label: 'Kalkulator', icon: Calculator },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

const TAB_TITLES: Record<ActiveTab, { title: string; subtitle: string }> = {
  overview: {
    title: 'Ringkasan Performa',
    subtitle: 'Pantau profit/loss bersih, winrate, dan pertumbuhan ekuitas akun aktif Anda.',
  },
  journal: {
    title: 'Log Jurnal Trading',
    subtitle: 'Kelola seluruh posisi, filter hasil, dan ekspor laporan Excel rapi (.xlsx).',
  },
  analytics: {
    title: 'Analitik & Kalender P/L',
    subtitle: 'Evaluasi kinerja harian, pair terbaik, strategi, sesi, dan disiplin emosi.',
  },
  probability: {
    title: 'Analisis & Simulator Probabilitas',
    subtitle: 'Ukur peluang menang, edge statistik, risiko loss beruntun, dan skenario target.',
  },
  calculator: {
    title: 'Kalkulator Lot & Simulasi',
    subtitle: 'Hitung ukuran lot ideal dan proyeksikan hasil berdasarkan winrate & RR.',
  },
  settings: {
    title: 'Akun Trading & Pengaturan',
    subtitle: 'Kelola multi akun (Scalping/Swing, USD/IDR/IDC/CENT) dan catatan tiap akun.',
  },
  admin: {
    title: 'Mode Admin NMC FX',
    subtitle: 'Pantau ID akun MT4/MT5, broker, tipe akun, dan modal seluruh member terdaftar.',
  },
};

function AppContent() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('nmcfx-theme');
      if (saved === 'light') return false;
      return true;
    } catch {
      return true;
    }
  });

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [accounts, setAccounts] = useState<TradingAccount[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [activeAccountId, setActiveAccountId] = useState<string>('');

  const [trades, setTrades] = useState<TradeEntry[]>([]);
  const [loadingTrades, setLoadingTrades] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTrade, setEditingTrade] = useState<TradeEntry | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<TradingAccount | null>(null);
  const [emblemError, setEmblemError] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [isAdminDoc, setIsAdminDoc] = useState(false);

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('nmcfx-theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  };

  // Auth listener & profile hydration
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setAccounts([]);
        setTrades([]);
        setActiveAccountId('');
        setIsAdminDoc(false);
        setAuthReady(true);
        return;
      }
      try {
        const ensured = await ensureUserProfile(nextUser);
        setProfile(ensured);
        await ensureDefaultAccount(nextUser.uid, ensured);
        const adminFlag = await checkIsAdminDoc(nextUser.uid);
        setIsAdminDoc(adminFlag);
      } catch (err) {
        console.error('Failed to ensure profile/default account:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const isAdminUser = Boolean(
    user?.emailVerified && (isAdminEmail(user.email) || isAdminDoc),
  );

  const isMemberApproved = Boolean(
    isAdminUser || profile?.approvalStatus === 'approved',
  );

  const uid = user?.uid;
  const hasProfile = Boolean(profile);

  // Live listener for own profile so Admin ACC unlocks journal in real time
  useEffect(() => {
    if (!authReady || !uid || !hasProfile) return;
    const ref = doc(db, 'users', uid);
    const unsubscribe = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        } else {
          setProfile(null);
          setAccounts([]);
          setTrades([]);
          setActiveAccountId('');
        }
      },
      () => {
        // ignore transient errors; main auth flow handles initial fetch
      },
    );
    return unsubscribe;
  }, [authReady, uid, hasProfile]);

  // Live listener for member's trading accounts (only when approved)
  useEffect(() => {
    if (!authReady || !uid || !hasProfile || !isMemberApproved) return;
    setLoadingAccounts(true);

    const path = `users/${uid}/accounts`;
    const accQuery = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50),
    );

    const unsubscribe = onSnapshot(
      accQuery,
      (snapshot) => {
        const docs: TradingAccount[] = snapshot.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TradingAccount, 'id'>),
          }))
          .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));

        setAccounts(docs);
        setLoadingAccounts(false);

        setActiveAccountId((prev) => {
          if (prev && docs.some((a) => a.id === prev)) return prev;
          try {
            const saved = localStorage.getItem(`nmcfx-acc-${uid}`);
            if (saved && docs.some((a) => a.id === saved)) return saved;
          } catch {
            // ignore
          }
          return docs[0]?.id || '';
        });
      },
      (error) => {
        setLoadingAccounts(false);
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );

    return unsubscribe;
  }, [authReady, uid, hasProfile, isMemberApproved]);

  // Persist active account selection per member
  useEffect(() => {
    if (!uid || !activeAccountId) return;
    try {
      localStorage.setItem(`nmcfx-acc-${uid}`, activeAccountId);
    } catch {
      // ignore
    }
  }, [uid, activeAccountId]);

  // Scoped Firestore live listener for authenticated member's trades (only when approved)
  useEffect(() => {
    if (!authReady || !uid || !hasProfile || !isMemberApproved) return;
    setLoadingTrades(true);

    const path = `users/${uid}/trades`;
    const tradesQuery = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(250),
    );

    const unsubscribe = onSnapshot(
      tradesQuery,
      (snapshot) => {
        const docs: TradeEntry[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TradeEntry, 'id'>),
        }));
        setTrades(docs);
        setLoadingTrades(false);
      },
      (error) => {
        setLoadingTrades(false);
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );

    return unsubscribe;
  }, [authReady, uid, hasProfile, isMemberApproved]);

  // Active trading account (fallback to profile defaults if accounts still hydrating)
  const fallbackAccount: TradingAccount = useMemo(
    () => ({
      id: 'default-account',
      ownerId: uid || '',
      name: 'Akun Utama',
      broker: '',
      currency: profile?.displayCurrency || 'USD',
      startingBalance: profile?.startingBalance ?? 0,
      monthlyTarget: profile?.monthlyTarget ?? 0,
      maxDailyLossPct: profile?.maxDailyLossPct ?? 3,
      tradingStyle: profile?.tradingStyle || 'Intraday',
      notes: '',
    }),
    [uid, profile],
  );

  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === activeAccountId) || accounts[0] || fallbackAccount,
    [accounts, activeAccountId, fallbackAccount],
  );

  const activeAccountApproved = Boolean(
    isAdminUser ||
      !activeAccount.approvalStatus ||
      activeAccount.approvalStatus === 'approved',
  );

  const firstAccountId = accounts[0]?.id;

  // Trades belonging to the currently active trading account
  // Legacy trades created before multi-account support (no accountId) map to the first account
  const activeTrades = useMemo(
    () =>
      trades.filter(
        (t) =>
          t.accountId === activeAccount.id ||
          (!t.accountId && activeAccount.id === firstAccountId),
      ),
    [trades, activeAccount.id, firstAccountId],
  );

  const stats = useMemo(
    () => calculateDashboardStats(activeTrades, activeAccount.startingBalance),
    [activeTrades, activeAccount.startingBalance],
  );

  const equityCurve = useMemo(
    () => buildEquityCurve(activeTrades, activeAccount.startingBalance),
    [activeTrades, activeAccount.startingBalance],
  );

  const pairBreakdown = useMemo(
    () => buildBreakdown(activeTrades, (t) => t.pair),
    [activeTrades],
  );

  const handleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('Login dibatalkan. Silakan klik Masuk dengan Google untuk melanjutkan.');
      } else {
        setAuthError('Gagal masuk dengan Google. Pastikan pop-up diizinkan lalu coba lagi.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveTab('overview');
  };

  const handleOpenAddModal = () => {
    if (!activeAccountApproved) {
      showToast(
        activeAccount.approvalStatus === 'rejected'
          ? 'Akun ini ditolak admin. Perbaiki ID & broker lalu ajukan ulang ACC.'
          : 'Akun ini masih menunggu ACC admin sebelum bisa mencatat trade.',
      );
      return;
    }
    setEditingTrade(null);
    setModalOpen(true);
  };

  const handleOpenEditModal = (trade: TradeEntry) => {
    setEditingTrade(trade);
    setModalOpen(true);
  };

  const handleOpenAddAccountModal = () => {
    setEditingAccount(null);
    setAccountModalOpen(true);
  };

  const handleOpenEditAccountModal = (account: TradingAccount) => {
    setEditingAccount(account);
    setAccountModalOpen(true);
  };

  const handleSaveAccount = async (input: TradingAccountInput) => {
    if (!uid) return;
    if (editingAccount) {
      const resubmit =
        !isAdminUser &&
        (editingAccount.approvalStatus === 'pending' ||
          editingAccount.approvalStatus === 'rejected');
      await updateTradingAccount(uid, editingAccount.id, input, resubmit);
      showToast(
        resubmit
          ? `Akun "${input.name}" dikirim ulang untuk ACC admin.`
          : `Akun "${input.name}" berhasil diperbarui.`,
      );
    } else {
      const newId = await createTradingAccount(uid, input, isAdminUser);
      setActiveAccountId(newId);
      showToast(
        isAdminUser
          ? `Akun trading "${input.name}" (${input.currency}) berhasil dibuat.`
          : `Akun "${input.name}" berhasil diajukan. Menunggu ACC admin.`,
      );
    }
  };

  const handleDeleteAccount = async (accountId: string) => {
    if (!uid || accounts.length <= 1) return;
    await deleteTradingAccount(uid, accountId);
    if (activeAccountId === accountId) {
      const remaining = accounts.find((a) => a.id !== accountId);
      if (remaining) setActiveAccountId(remaining.id);
    }
    showToast('Akun trading berhasil dihapus.');
  };

  const handleSaveTrade = async (
    data: TradeFormInput,
    accountCurrency: AccountCurrency,
    imageAction: TradeImageAction,
  ) => {
    if (!uid || !profile) return;
    if (editingTrade) {
      await updateTrade(uid, editingTrade.id, data, accountCurrency, profile.usdToIdrRate);
      if (imageAction.changed) {
        if (imageAction.imageData) {
          await saveTradeImage(uid, editingTrade.id, imageAction.imageData);
        } else {
          await deleteTradeImage(uid, editingTrade.id);
        }
      }
      showToast('Catatan trade berhasil diperbarui.');
    } else {
      const tradeId = await createTrade(uid, data, accountCurrency, profile.usdToIdrRate);
      if (imageAction.imageData) {
        await saveTradeImage(uid, tradeId, imageAction.imageData);
      }
      showToast('Trade baru berhasil ditambahkan ke jurnal.');
    }
  };

  const handleDeleteTrade = async (tradeId: string) => {
    if (!uid) return;
    await deleteTrade(uid, tradeId);
    showToast('Catatan trade berhasil dihapus.');
  };

  const handleSeedSamples = async () => {
    if (!uid || !profile) return;
    setSeeding(true);
    try {
      const count = await seedSampleTrades(
        uid,
        activeAccount.id,
        activeAccount.currency,
        profile.usdToIdrRate,
      );
      showToast(`${count} data contoh dimuat ke "${activeAccount.name}".`);
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveProfile = async (updates: {
    displayName: string;
    startingBalance: number;
    monthlyTarget: number;
    maxDailyLossPct: number;
    tradingStyle: TradingStyle;
    displayCurrency: DisplayCurrency;
    usdToIdrRate: number;
  }) => {
    if (!uid || !profile) return;
    await updateUserProfile(uid, updates);
    setProfile({
      ...profile,
      ...updates,
    });
    showToast('Pengaturan member berhasil disimpan.');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 dark:bg-[#090909]">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-neutral-300 dark:border-neutral-700 border-t-orange-500" />
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Memuat NMC FX Jurnal Trading...
          </p>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return (
      <LandingPage
        onSignIn={handleSignIn}
        signingIn={signingIn}
        authError={authError}
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((d) => !d)}
      />
    );
  }

  if (!isMemberApproved) {
    return (
      <PendingApprovalScreen
        profile={profile}
        onSubmitVerification={async (tradingId, brokerName) => {
          await submitMemberVerification(user.uid, tradingId, brokerName);
          showToast('Data verifikasi terkirim. Menunggu ACC admin.');
        }}
        onSignOut={handleSignOut}
      />
    );
  }

  const headerInfo = TAB_TITLES[activeTab];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Brand */}
        <div className="flex h-16 items-center gap-3 border-b border-neutral-200 dark:border-neutral-800 px-5">
          {!emblemError ? (
            <img
              src={BRAND_ASSETS.emblem}
              alt="NMC FX"
              referrerPolicy="no-referrer"
              onError={() => setEmblemError(true)}
              className="h-8 w-8 rounded-lg object-contain bg-black p-0.5 border border-neutral-700/60"
            />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-600 font-display text-xs font-extrabold text-white">
              FX
            </div>
          )}
          <span className="font-display text-base font-extrabold tracking-tight text-neutral-900 dark:text-white whitespace-nowrap">
            NMC FX
          </span>
        </div>

        {/* Trading Account Switcher */}
        <div className="border-b border-neutral-200 dark:border-neutral-800 p-3 space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              Akun Trading Aktif
            </span>
            <button
              type="button"
              onClick={() => {
                handleOpenAddAccountModal();
                setMobileMenuOpen(false);
              }}
              className="text-[11px] font-semibold text-orange-600 dark:text-orange-400 hover:underline whitespace-nowrap"
            >
              + Tambah
            </button>
          </div>

          <select
            value={activeAccount.id}
            onChange={(e) => {
              setActiveAccountId(e.target.value);
              setMobileMenuOpen(false);
            }}
            aria-label="Pilih akun trading"
            className="h-9 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-2.5 text-xs font-semibold text-neutral-900 dark:text-white focus:border-orange-500 focus:outline-none"
          >
            {(accounts.length > 0 ? accounts : [activeAccount]).map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} · {acc.currency} · {acc.tradingStyle}
                {acc.approvalStatus === 'pending'
                  ? ' (Menunggu ACC)'
                  : acc.approvalStatus === 'rejected'
                    ? ' (Ditolak)'
                    : ''}
              </option>
            ))}
          </select>

          <div className="flex items-center justify-between px-1 text-[11px]">
            <span className="font-semibold text-orange-600 dark:text-orange-400">
              Akun {activeAccount.tradingStyle}
            </span>
            <span className="font-mono font-bold tabular-nums text-neutral-900 dark:text-white">
              {formatMoney(stats.currentBalance, activeAccount.currency, profile.usdToIdrRate)}
            </span>
          </div>
          {activeAccount.notes && (
            <p className="px-1 text-[10px] leading-snug text-neutral-500 dark:text-neutral-400 line-clamp-2">
              {activeAccount.notes}
            </p>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="p-3 space-y-1">
          {[
            ...NAV_ITEMS,
            ...(isAdminUser
              ? [{ id: 'admin' as ActiveTab, label: 'Mode Admin', icon: ShieldCheck }]
              : []),
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-orange-600/10 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400'
                    : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800/70 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Member Info */}
      <div className="border-t border-neutral-200 dark:border-neutral-800 p-4">
        <div className="flex items-center gap-3">
          {profile.photoURL ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-full object-cover border border-neutral-200 dark:border-neutral-700 shrink-0"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-500/15 text-xs font-bold text-orange-600 dark:text-orange-400 shrink-0">
              {profile.displayName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-neutral-900 dark:text-white">
              {profile.displayName}
            </p>
            <p className="truncate text-xs text-neutral-500 dark:text-neutral-400">
              {accounts.length} akun · {activeAccount.currency}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 dark:bg-[#090909] dark:text-neutral-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0E0E10] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-white dark:bg-[#0E0E10] border-r border-neutral-200 dark:border-neutral-800 h-full">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Tutup menu"
              className="absolute right-3 top-4 flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/90 dark:bg-[#090909]/90 backdrop-blur-md px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 lg:hidden shrink-0"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-base sm:text-lg font-bold text-neutral-900 dark:text-white">
                {headerInfo.title}
              </h1>
              <p className="hidden sm:block truncate text-xs text-neutral-500 dark:text-neutral-400">
                {activeAccount.name} · {activeAccount.currency} · Akun {activeAccount.tradingStyle} · {headerInfo.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/60 dark:hover:bg-neutral-800 transition-colors shrink-0"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleOpenAddModal}
              disabled={!activeAccountApproved}
              title={
                activeAccountApproved
                  ? 'Catat trade baru'
                  : 'Menunggu ACC admin untuk akun ini'
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 sm:px-4 text-xs sm:text-sm font-semibold text-white hover:bg-orange-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Catat Trade</span>
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6 lg:p-8">
          {!activeAccountApproved && activeTab !== 'settings' && activeTab !== 'admin' && (
            <div
              className={`mb-5 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                activeAccount.approvalStatus === 'rejected'
                  ? 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
                  : 'border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-300'
              }`}
            >
              <div className="text-xs leading-relaxed">
                <p className="font-bold">
                  {activeAccount.approvalStatus === 'rejected'
                    ? `Akun "${activeAccount.name}" ditolak admin.`
                    : `Akun "${activeAccount.name}" sedang menunggu ACC admin.`}
                </p>
                <p className="mt-0.5 opacity-90">
                  {activeAccount.approvalStatus === 'rejected'
                    ? activeAccount.approvalNote ||
                      'Periksa kembali ID MT4/MT5 dan nama broker Anda lalu ajukan ulang.'
                    : 'Pencatatan trade pada akun ini akan terbuka otomatis setelah admin memverifikasi ID MT4/MT5 & broker.'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleOpenEditAccountModal(activeAccount)}
                  className="rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-500 transition-colors whitespace-nowrap"
                >
                  Edit ID &amp; Broker
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className="rounded-lg border border-current/30 px-3 py-1.5 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
                >
                  Kelola Akun
                </button>
              </div>
            </div>
          )}
          {activeTab === 'overview' && (
            <OverviewTab
              account={activeAccount}
              usdToIdrRate={profile.usdToIdrRate}
              trades={activeTrades}
              stats={stats}
              equityCurve={equityCurve}
              pairBreakdown={pairBreakdown}
              loading={loadingTrades || loadingAccounts}
              onAddTrade={handleOpenAddModal}
              onEditTrade={handleOpenEditModal}
              onSeedSamples={handleSeedSamples}
              seeding={seeding}
              onGoToJournal={() => setActiveTab('journal')}
              onGoToProbability={() => setActiveTab('probability')}
            />
          )}

          {activeTab === 'journal' && (
            <JournalTab
              trades={activeTrades}
              account={activeAccount}
              startingBalance={activeAccount.startingBalance}
              currency={activeAccount.currency}
              accountName={activeAccount.name}
              usdToIdrRate={profile.usdToIdrRate}
              ownerUid={user.uid}
              onAddTrade={handleOpenAddModal}
              onEditTrade={handleOpenEditModal}
              onDeleteTrade={handleDeleteTrade}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsTab
              trades={activeTrades}
              currency={activeAccount.currency}
              usdToIdrRate={profile.usdToIdrRate}
            />
          )}

          {activeTab === 'probability' && (
            <ProbabilityTab
              key={activeAccount.id}
              account={activeAccount}
              trades={activeTrades}
              stats={stats}
              usdToIdrRate={profile.usdToIdrRate}
              onAddTrade={handleOpenAddModal}
            />
          )}

          {activeTab === 'calculator' && (
            <CalculatorTab
              key={activeAccount.id}
              defaultBalance={stats.currentBalance || activeAccount.startingBalance}
              currency={activeAccount.currency}
              usdToIdrRate={profile.usdToIdrRate}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              profile={profile}
              accounts={accounts.length > 0 ? accounts : [activeAccount]}
              activeAccountId={activeAccount.id}
              allTrades={trades}
              onSelectAccount={(id) => {
                setActiveAccountId(id);
                setActiveTab('overview');
              }}
              onAddAccount={handleOpenAddAccountModal}
              onEditAccount={handleOpenEditAccountModal}
              onDeleteAccount={handleDeleteAccount}
              onSaveProfile={handleSaveProfile}
              onSignOut={handleSignOut}
            />
          )}

          {activeTab === 'admin' && isAdminUser && (
            <AdminLockGate adminUid={user.uid} />
          )}
        </main>
      </div>

      {/* Add / Edit Trade Modal */}
      <TradeModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveTrade}
        editingTrade={editingTrade}
        accounts={accounts.length > 0 ? accounts : [activeAccount]}
        activeAccountId={activeAccount.id}
        usdToIdrRate={profile.usdToIdrRate}
        ownerUid={user.uid}
      />

      {/* Add / Edit Trading Account Modal */}
      <AccountModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        onSubmit={handleSaveAccount}
        editingAccount={editingAccount}
        isAdminUser={isAdminUser}
      />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-xl border border-orange-500/40 bg-neutral-900 px-4 py-3 text-xs font-medium text-white shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
