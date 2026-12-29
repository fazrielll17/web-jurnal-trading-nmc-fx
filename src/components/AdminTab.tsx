import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileSpreadsheet,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import {
  isAdminEmail,
  AdminAccountRow,
  AdminMemberRow,
  ApprovalStatus,
  TradingStyle,
} from '../types/trading';
import {
  adminDeleteMember,
  adminDeleteTradingAccount,
  fetchAdminDirectory,
  updateAccountApprovalStatus,
  updateMemberApprovalStatus,
} from '../services/firestoreService';
import { formatMoney } from '../utils/calculations';
import { exportAdminDirectoryToExcel } from '../utils/excelExport';

type AdminSubTab = 'approvals' | 'accounts';

interface AdminTabProps {
  currentAdminUid?: string;
  onLock?: () => void;
  onChangePassword?: () => void;
}

type DeleteTarget =
  | { kind: 'member'; member: AdminMemberRow }
  | { kind: 'account'; row: AdminAccountRow };

export function AdminTab({ currentAdminUid, onLock, onChangePassword }: AdminTabProps) {
  const [subTab, setSubTab] = useState<AdminSubTab>('approvals');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [totalMembers, setTotalMembers] = useState(0);
  const [members, setMembers] = useState<AdminMemberRow[]>([]);
  const [rows, setRows] = useState<AdminAccountRow[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ApprovalStatus>('ALL');
  const [accountStatusFilter, setAccountStatusFilter] = useState<'ALL' | ApprovalStatus>('ALL');
  const [brokerFilter, setBrokerFilter] = useState('ALL');
  const [styleFilter, setStyleFilter] = useState<'ALL' | TradingStyle>('ALL');
  const [currencyFilter, setCurrencyFilter] = useState('ALL');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [rejectingUid, setRejectingUid] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busyAccountKey, setBusyAccountKey] = useState<string | null>(null);
  const [rejectingAccountKey, setRejectingAccountKey] = useState<string | null>(null);
  const [accountRejectReason, setAccountRejectReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    setError(null);
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const result = await fetchAdminDirectory();
      setTotalMembers(result.totalMembers);
      setMembers(result.members);
      setRows(result.rows);
    } catch {
      setError('Gagal memuat data member. Pastikan Anda login dengan akun admin terverifikasi.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const pendingCount = useMemo(
    () => members.filter((m) => m.approvalStatus === 'pending').length,
    [members],
  );
  const pendingAccountCount = useMemo(
    () => rows.filter((r) => r.approvalStatus === 'pending').length,
    [rows],
  );
  const approvedCount = useMemo(
    () => members.filter((m) => m.approvalStatus === 'approved').length,
    [members],
  );

  const brokerStats = useMemo(() => {
    const counts = new Map<string, number>();
    rows.forEach((r) => {
      const key = r.broker.trim() || 'Belum diisi';
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);
  }, [rows]);

  const uniqueBrokers = useMemo(
    () => brokerStats.map((b) => b.label),
    [brokerStats],
  );

  const topBroker = useMemo(() => {
    const filled = brokerStats.filter((b) => b.label !== 'Belum diisi');
    return filled[0] || null;
  }, [brokerStats]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (statusFilter !== 'ALL' && m.approvalStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        m.displayName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.tradingId.toLowerCase().includes(q) ||
        m.brokerName.toLowerCase().includes(q)
      );
    });
  }, [members, search, statusFilter]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (accountStatusFilter !== 'ALL' && r.approvalStatus !== accountStatusFilter) {
        return false;
      }
      const brokerLabel = r.broker.trim() || 'Belum diisi';
      if (brokerFilter !== 'ALL' && brokerLabel !== brokerFilter) return false;
      if (styleFilter !== 'ALL' && r.tradingStyle !== styleFilter) return false;
      if (currencyFilter !== 'ALL' && r.currency !== currencyFilter) return false;
      if (!q) return true;
      return (
        r.memberName.toLowerCase().includes(q) ||
        r.memberEmail.toLowerCase().includes(q) ||
        r.accountName.toLowerCase().includes(q) ||
        r.accountNumber.toLowerCase().includes(q) ||
        r.broker.toLowerCase().includes(q) ||
        r.notes.toLowerCase().includes(q)
      );
    });
  }, [rows, search, accountStatusFilter, brokerFilter, styleFilter, currencyFilter]);

  const handleCopyId = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // clipboard fallback ignored in restricted frames
    }
  };

  const handleSetApproval = async (
    uid: string,
    status: ApprovalStatus,
    note = '',
  ) => {
    setError(null);
    setBusyUid(uid);
    try {
      await updateMemberApprovalStatus(uid, status, note);
      setMembers((prev) =>
        prev.map((m) =>
          m.uid === uid
            ? {
                ...m,
                approvalStatus: status,
                approvalNote: note.trim(),
              }
            : m,
        ),
      );
      if (status === 'approved') {
        setRows((prev) =>
          prev.map((r) =>
            r.ownerId === uid &&
            r.accountId === 'default-account' &&
            r.approvalStatus === 'pending'
              ? { ...r, approvalStatus: 'approved', approvalNote: '' }
              : r,
          ),
        );
      }
      setRejectingUid(null);
      setRejectReason('');
    } catch {
      setError('Gagal memperbarui status ACC member. Coba muat ulang halaman.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleSetAccountApproval = async (
    row: AdminAccountRow,
    status: ApprovalStatus,
    note = '',
  ) => {
    const rowKey = `${row.ownerId}-${row.accountId}`;
    setError(null);
    setNotice(null);
    setBusyAccountKey(rowKey);
    try {
      await updateAccountApprovalStatus(row.ownerId, row.accountId, status, note);
      setRows((prev) =>
        prev.map((r) =>
          r.ownerId === row.ownerId && r.accountId === row.accountId
            ? { ...r, approvalStatus: status, approvalNote: note.trim() }
            : r,
        ),
      );
      setRejectingAccountKey(null);
      setAccountRejectReason('');
      setNotice(
        status === 'approved'
          ? `Akun "${row.accountName}" milik ${row.memberName} berhasil di-ACC.`
          : `Akun "${row.accountName}" milik ${row.memberName} ditolak.`,
      );
    } catch {
      setError('Gagal memperbarui status ACC akun trading. Coba muat ulang halaman.');
    } finally {
      setBusyAccountKey(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setError(null);
    setNotice(null);
    setDeleting(true);
    try {
      if (deleteTarget.kind === 'member') {
        const target = deleteTarget.member;
        const removedAccounts = await adminDeleteMember(target.uid);
        setMembers((prev) => prev.filter((m) => m.uid !== target.uid));
        setRows((prev) => prev.filter((r) => r.ownerId !== target.uid));
        setTotalMembers((prev) => Math.max(0, prev - 1));
        setNotice(
          `Akun member "${target.displayName}" dan ${removedAccounts} akun trading berhasil dihapus.`,
        );
      } else {
        const row = deleteTarget.row;
        await adminDeleteTradingAccount(row.ownerId, row.accountId);
        setRows((prev) =>
          prev.filter((r) => !(r.ownerId === row.ownerId && r.accountId === row.accountId)),
        );
        setMembers((prev) =>
          prev.map((m) =>
            m.uid === row.ownerId
              ? { ...m, accountCount: Math.max(0, m.accountCount - 1) }
              : m,
          ),
        );
        setNotice(
          `Akun trading "${row.accountName}" milik ${row.memberName} berhasil dihapus.`,
        );
      }
      setDeleteTarget(null);
    } catch {
      setError('Gagal menghapus data. Pastikan Anda login dengan akun admin terverifikasi.');
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      await exportAdminDirectoryToExcel(filteredRows, members);
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416]"
            />
          ))}
        </div>
        <div className="h-72 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Admin Header Strip */}
      <div className="flex flex-col gap-3 rounded-xl border border-orange-500/30 bg-orange-500/5 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-orange-600 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-neutral-900 dark:text-white">
              Panel Admin NMC FX — Cek ID &amp; ACC Jurnal Member
            </h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              Cek ID akun MT4/MT5 &amp; broker member terlebih dahulu, lalu klik <strong>ACC Jurnal</strong> untuk membuka akses trading jurnal mereka.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onChangePassword && (
            <button
              type="button"
              onClick={onChangePassword}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#141416] px-3 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Ganti Password
            </button>
          )}
          {onLock && (
            <button
              type="button"
              onClick={onLock}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-orange-500/40 bg-orange-500/10 px-3 text-xs font-semibold text-orange-600 dark:text-orange-400 hover:bg-orange-500/20 transition-colors"
            >
              <Lock className="h-3.5 w-3.5" />
              Kunci Admin
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadData(true)}
            disabled={refreshing}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#141416] px-3 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={(filteredRows.length === 0 && members.length === 0) || exporting}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 text-xs font-semibold text-white hover:bg-orange-500 disabled:opacity-50 transition-colors"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {exporting ? 'Membuat Excel...' : 'Ekspor Excel (.xlsx)'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-400">
          {notice}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-4">
          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>Total Member</span>
            <Users className="h-4 w-4 text-orange-500" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-neutral-900 dark:text-white">
            {totalMembers}
          </p>
        </div>

        <div className="rounded-xl border border-orange-500/30 bg-white dark:bg-[#141416] p-4">
          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>Menunggu ACC</span>
            <Clock className="h-4 w-4 text-orange-500" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-orange-500">
            {pendingCount + pendingAccountCount}
          </p>
          <p className="mt-0.5 text-[10px] text-neutral-500 dark:text-neutral-400">
            {pendingCount} member · {pendingAccountCount} akun baru
          </p>
        </div>

        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-4">
          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>Sudah Di-ACC</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {approvedCount}
          </p>
        </div>

        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-4">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Broker Terpopuler</p>
          <p className="mt-1.5 truncate font-display text-lg font-bold text-orange-500">
            {topBroker ? `${topBroker.label} (${topBroker.count})` : 'Belum ada'}
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="inline-flex rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-1">
        <button
          type="button"
          onClick={() => setSubTab('approvals')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
            subTab === 'approvals'
              ? 'bg-orange-600 text-white'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          Persetujuan Member (ACC){pendingCount > 0 ? ` · ${pendingCount}` : ''}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('accounts')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
            subTab === 'accounts'
              ? 'bg-orange-600 text-white'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          Semua Akun &amp; Broker ({rows.length}){pendingAccountCount > 0 ? ` · ${pendingAccountCount} Menunggu` : ''}
        </button>
      </div>

      {subTab === 'approvals' ? (
        <div className="space-y-4">
          {/* Approval Filters */}
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-4">
            <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-neutral-100 dark:bg-[#090909] p-1">
              {(
                [
                  { id: 'ALL', label: 'Semua' },
                  { id: 'pending', label: `Menunggu (${pendingCount})` },
                  { id: 'approved', label: 'Sudah ACC' },
                  { id: 'rejected', label: 'Ditolak' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(item.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    statusFilter === item.id
                      ? 'bg-white dark:bg-[#222226] text-neutral-900 dark:text-white shadow-sm'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, email, ID akun, atau broker..."
                className="h-9 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] pl-9 pr-3 text-xs text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Member Approval Table */}
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] overflow-hidden">
            {filteredMembers.length === 0 ? (
              <div className="py-14 px-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
                Tidak ada member yang cocok dengan filter status saat ini.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#0E0E10] text-neutral-500 dark:text-neutral-400">
                      <th className="py-3 pl-5 pr-3 font-medium">Member</th>
                      <th className="py-3 px-3 font-medium">ID Akun (MT4/MT5)</th>
                      <th className="py-3 px-3 font-medium">Broker</th>
                      <th className="py-3 px-3 font-medium">Status ACC</th>
                      <th className="py-3 px-3 font-medium">Catatan Admin</th>
                      <th className="py-3 pl-3 pr-5 font-medium text-right">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
                    {filteredMembers.map((m) => {
                      const isBusy = busyUid === m.uid;
                      const isRejecting = rejectingUid === m.uid;
                      return (
                        <tr
                          key={m.uid}
                          className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors align-top"
                        >
                          <td className="py-3 pl-5 pr-3">
                            <p className="font-semibold text-neutral-900 dark:text-white">
                              {m.displayName}
                            </p>
                            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                              {m.email}
                            </p>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {m.tradingId ? (
                              <div className="inline-flex items-center gap-1.5">
                                <span className="font-mono font-bold text-neutral-900 dark:text-white">
                                  {m.tradingId}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void handleCopyId(m.uid, m.tradingId)}
                                  aria-label="Salin ID"
                                  className="flex h-6 w-6 items-center justify-center rounded text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700 hover:text-neutral-900 dark:hover:text-white"
                                >
                                  {copiedKey === m.uid ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </div>
                            ) : (
                              <span className="text-neutral-400 italic">Belum diisi</span>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {m.brokerName ? (
                              <span className="font-semibold text-orange-600 dark:text-orange-400">
                                {m.brokerName}
                              </span>
                            ) : (
                              <span className="text-neutral-400 italic">Belum diisi</span>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`font-mono font-bold ${
                                m.approvalStatus === 'approved'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : m.approvalStatus === 'rejected'
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-orange-600 dark:text-orange-400'
                              }`}
                            >
                              {m.approvalStatus === 'approved'
                                ? 'SUDAH ACC'
                                : m.approvalStatus === 'rejected'
                                  ? 'DITOLAK'
                                  : 'MENUNGGU ACC'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-neutral-500 dark:text-neutral-400 max-w-[220px]">
                            {m.approvalNote || '-'}
                          </td>
                          <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                            {isRejecting ? (
                              <div className="flex flex-col items-end gap-1.5 min-w-[220px]">
                                <input
                                  type="text"
                                  maxLength={200}
                                  value={rejectReason}
                                  onChange={(e) => setRejectReason(e.target.value)}
                                  placeholder="Alasan penolakan (opsional)..."
                                  className="h-8 w-full rounded-md border border-red-400/60 bg-white dark:bg-[#090909] px-2.5 text-[11px] text-neutral-900 dark:text-white focus:outline-none"
                                />
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleSetApproval(
                                        m.uid,
                                        'rejected',
                                        rejectReason || 'ID akun belum terdaftar di NMC FX.',
                                      )
                                    }
                                    className="rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-500 disabled:opacity-60"
                                  >
                                    Kirim Penolakan
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRejectingUid(null);
                                      setRejectReason('');
                                    }}
                                    className="rounded-md border border-neutral-300 dark:border-neutral-700 px-2.5 py-1 text-[11px]"
                                  >
                                    Batal
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                {m.approvalStatus !== 'approved' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleSetApproval(m.uid, 'approved', '')
                                    }
                                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-60 transition-colors"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    ACC Jurnal
                                  </button>
                                )}
                                {m.approvalStatus !== 'rejected' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => {
                                      setRejectingUid(m.uid);
                                      setRejectReason(m.approvalNote || '');
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md border border-red-500/40 px-2.5 py-1.5 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 disabled:opacity-60 transition-colors"
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                    {m.approvalStatus === 'approved' ? 'Cabut ACC' : 'Tolak'}
                                  </button>
                                )}
                                {m.uid !== currentAdminUid && !isAdminEmail(m.email) && (
                                    <button
                                      type="button"
                                      disabled={isBusy || deleting}
                                      onClick={() => setDeleteTarget({ kind: 'member', member: m })}
                                      aria-label={`Hapus member ${m.displayName}`}
                                      title="Hapus akun member"
                                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-500 hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-60 transition-colors"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Broker Distribution */}
          {brokerStats.length > 0 && (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-5">
              <h3 className="font-display text-sm font-bold text-neutral-900 dark:text-white mb-4">
                Distribusi Broker Member
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {brokerStats.map((b) => {
                  const pct = rows.length > 0 ? (b.count / rows.length) * 100 : 0;
                  return (
                    <div key={b.label}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span
                          className={`font-semibold truncate ${
                            b.label === 'Belum diisi'
                              ? 'text-neutral-500 dark:text-neutral-400 italic'
                              : 'text-neutral-900 dark:text-white'
                          }`}
                        >
                          {b.label}
                        </span>
                        <span className="font-mono text-neutral-500 tabular-nums shrink-0 ml-2">
                          {b.count} akun ({pct.toFixed(0)}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                        <div
                          className={`h-full rounded-full ${
                            b.label === 'Belum diisi' ? 'bg-neutral-400' : 'bg-orange-500'
                          }`}
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Account Filters */}
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-4">
            <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-neutral-100 dark:bg-[#090909] p-1">
              {(
                [
                  { id: 'ALL', label: 'Semua' },
                  { id: 'pending', label: `Menunggu (${pendingAccountCount})` },
                  { id: 'approved', label: 'Sudah ACC' },
                  { id: 'rejected', label: 'Ditolak' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAccountStatusFilter(item.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    accountStatusFilter === item.id
                      ? 'bg-white dark:bg-[#222226] text-neutral-900 dark:text-white shadow-sm'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama member, email, ID akun, atau broker..."
                className="h-9 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] pl-9 pr-3 text-xs text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <select
              value={brokerFilter}
              onChange={(e) => setBrokerFilter(e.target.value)}
              aria-label="Filter broker"
              className="h-9 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-2.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
            >
              <option value="ALL">Semua Broker</option>
              {uniqueBrokers.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              value={styleFilter}
              onChange={(e) => setStyleFilter(e.target.value as 'ALL' | TradingStyle)}
              aria-label="Filter tipe akun"
              className="h-9 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-2.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
            >
              <option value="ALL">Semua Tipe</option>
              <option value="Scalping">Scalping</option>
              <option value="Swing">Swing</option>
              <option value="Intraday">Intraday</option>
              <option value="Position">Position</option>
            </select>

            <select
              value={currencyFilter}
              onChange={(e) => setCurrencyFilter(e.target.value)}
              aria-label="Filter mata uang"
              className="h-9 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-2.5 font-mono text-xs text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
            >
              <option value="ALL">Semua Modal</option>
              <option value="USD">USD</option>
              <option value="IDR">IDR</option>
              <option value="IDC">IDC</option>
              <option value="CENT">CENT</option>
            </select>
          </div>

          {/* All Accounts Table */}
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] overflow-hidden">
            {filteredRows.length === 0 ? (
              <div className="py-14 px-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
                Tidak ada akun member yang cocok dengan filter saat ini.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1160px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#0E0E10] text-neutral-500 dark:text-neutral-400">
                      <th className="py-3 pl-5 pr-3 font-medium">Member</th>
                      <th className="py-3 px-3 font-medium">Nama Akun</th>
                      <th className="py-3 px-3 font-medium">ID Akun (MT4/MT5)</th>
                      <th className="py-3 px-3 font-medium">Broker</th>
                      <th className="py-3 px-3 font-medium">Tipe &amp; Modal</th>
                      <th className="py-3 px-3 font-medium text-right">Modal Awal</th>
                      <th className="py-3 px-3 font-medium">Status ACC</th>
                      <th className="py-3 pl-3 pr-5 font-medium text-right">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
                    {filteredRows.map((row) => {
                      const rowKey = `${row.ownerId}-${row.accountId}`;
                      const isAccBusy = busyAccountKey === rowKey;
                      const isAccRejecting = rejectingAccountKey === rowKey;
                      return (
                        <tr
                          key={rowKey}
                          className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors align-top"
                        >
                          <td className="py-3 pl-5 pr-3">
                            <p className="font-semibold text-neutral-900 dark:text-white">
                              {row.memberName}
                            </p>
                            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                              {row.memberEmail}
                            </p>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <p className="font-medium text-neutral-800 dark:text-neutral-200">
                              {row.accountName}
                            </p>
                            {row.notes && (
                              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 max-w-[180px] truncate">
                                {row.notes}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {row.accountNumber ? (
                              <div className="inline-flex items-center gap-1.5">
                                <span className="font-mono font-bold text-neutral-900 dark:text-white">
                                  {row.accountNumber}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void handleCopyId(rowKey, row.accountNumber)}
                                  aria-label="Salin ID Akun"
                                  className="flex h-6 w-6 items-center justify-center rounded text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700 hover:text-neutral-900 dark:hover:text-white"
                                >
                                  {copiedKey === rowKey ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </div>
                            ) : (
                              <span className="text-amber-600 dark:text-amber-400 italic">
                                Belum diisi
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {row.broker ? (
                              <span className="font-semibold text-orange-600 dark:text-orange-400">
                                {row.broker}
                              </span>
                            ) : (
                              <span className="text-amber-600 dark:text-amber-400 italic">
                                Belum diisi
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="font-semibold text-neutral-900 dark:text-white">
                              {row.tradingStyle}
                            </span>
                            <span className="mx-1.5 text-neutral-400">·</span>
                            <span className="font-mono text-neutral-600 dark:text-neutral-300">
                              {row.currency}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-neutral-700 dark:text-neutral-300 whitespace-nowrap">
                            {row.startingBalance > 0
                              ? formatMoney(row.startingBalance, row.currency)
                              : 'Belum diisi'}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`font-mono font-bold ${
                                row.approvalStatus === 'approved'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : row.approvalStatus === 'rejected'
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-orange-600 dark:text-orange-400'
                              }`}
                            >
                              {row.approvalStatus === 'approved'
                                ? 'SUDAH ACC'
                                : row.approvalStatus === 'rejected'
                                  ? 'DITOLAK'
                                  : 'MENUNGGU ACC'}
                            </span>
                            {row.approvalNote && (
                              <p className="mt-0.5 text-[10px] text-neutral-500 dark:text-neutral-400 max-w-[160px] truncate">
                                {row.approvalNote}
                              </p>
                            )}
                          </td>
                          <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                            {isAccRejecting ? (
                              <div className="flex flex-col items-end gap-1.5 min-w-[220px]">
                                <input
                                  type="text"
                                  maxLength={200}
                                  value={accountRejectReason}
                                  onChange={(e) => setAccountRejectReason(e.target.value)}
                                  placeholder="Alasan penolakan (opsional)..."
                                  className="h-8 w-full rounded-md border border-red-400/60 bg-white dark:bg-[#090909] px-2.5 text-[11px] text-neutral-900 dark:text-white focus:outline-none"
                                />
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isAccBusy}
                                    onClick={() =>
                                      void handleSetAccountApproval(
                                        row,
                                        'rejected',
                                        accountRejectReason || 'ID akun belum terdaftar di NMC FX.',
                                      )
                                    }
                                    className="rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-500 disabled:opacity-60"
                                  >
                                    Kirim Penolakan
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRejectingAccountKey(null);
                                      setAccountRejectReason('');
                                    }}
                                    className="rounded-md border border-neutral-300 dark:border-neutral-700 px-2.5 py-1 text-[11px]"
                                  >
                                    Batal
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                {row.approvalStatus !== 'approved' && (
                                  <button
                                    type="button"
                                    disabled={isAccBusy || deleting}
                                    onClick={() =>
                                      void handleSetAccountApproval(row, 'approved', '')
                                    }
                                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-60 transition-colors"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    ACC Akun
                                  </button>
                                )}
                                {row.approvalStatus !== 'rejected' && (
                                  <button
                                    type="button"
                                    disabled={isAccBusy || deleting}
                                    onClick={() => {
                                      setRejectingAccountKey(rowKey);
                                      setAccountRejectReason(row.approvalNote || '');
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md border border-orange-500/40 px-2.5 py-1.5 text-[11px] font-semibold text-orange-600 dark:text-orange-400 hover:bg-orange-500/10 disabled:opacity-60 transition-colors"
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                    {row.approvalStatus === 'approved' ? 'Cabut ACC' : 'Tolak'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={isAccBusy || deleting}
                                  onClick={() => setDeleteTarget({ kind: 'account', row })}
                                  aria-label={`Hapus akun ${row.accountName}`}
                                  title="Hapus akun trading"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-500 hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-60 transition-colors"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={() => !deleting && setDeleteTarget(null)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-red-500/30 bg-white dark:bg-[#141416] p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/15 text-red-600 dark:text-red-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-neutral-900 dark:text-white">
                  {deleteTarget.kind === 'member'
                    ? 'Hapus Akun Member?'
                    : 'Hapus Akun Trading?'}
                </h3>
                {deleteTarget.kind === 'member' ? (
                  <p className="mt-1.5 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                    Profil <strong className="text-neutral-900 dark:text-white">{deleteTarget.member.displayName}</strong>{' '}
                    ({deleteTarget.member.email}) beserta seluruh daftar akun tradingnya ({deleteTarget.member.accountCount} akun) akan dihapus dari database. Jika member tersebut login ulang nanti, statusnya kembali menunggu ACC admin.
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                    Akun trading <strong className="text-neutral-900 dark:text-white">{deleteTarget.row.accountName}</strong>
                    {deleteTarget.row.accountNumber ? ` (ID ${deleteTarget.row.accountNumber})` : ''} milik{' '}
                    <strong className="text-neutral-900 dark:text-white">{deleteTarget.row.memberName}</strong> akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="h-9 rounded-lg border border-neutral-300 dark:border-neutral-700 px-3.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {deleting ? 'Menghapus...' : 'Hapus Permanen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
