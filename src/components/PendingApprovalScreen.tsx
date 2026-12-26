import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, LogOut, Pencil, ShieldAlert } from 'lucide-react';
import { BRAND_ASSETS, UserProfile } from '../types/trading';

interface PendingApprovalScreenProps {
  profile: UserProfile;
  onSubmitVerification: (tradingId: string, brokerName: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function PendingApprovalScreen({
  profile,
  onSubmitVerification,
  onSignOut,
}: PendingApprovalScreenProps) {
  const status = profile.approvalStatus || 'pending';
  const hasSubmitted = Boolean(profile.tradingId?.trim() && profile.brokerName?.trim());

  const [editing, setEditing] = useState(!hasSubmitted || status === 'rejected');
  const [tradingId, setTradingId] = useState(profile.tradingId || '');
  const [brokerName, setBrokerName] = useState(profile.brokerName || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  useEffect(() => {
    setTradingId(profile.tradingId || '');
    setBrokerName(profile.brokerName || '');
    if (status === 'rejected' || !profile.tradingId?.trim() || !profile.brokerName?.trim()) {
      setEditing(true);
    }
  }, [profile.tradingId, profile.brokerName, status]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanId = tradingId.trim();
    const cleanBroker = brokerName.trim();
    if (!cleanId) {
      setError('ID Akun Trading (MT4/MT5) wajib diisi.');
      return;
    }
    if (!cleanBroker) {
      setError('Nama broker wajib diisi.');
      return;
    }
    try {
      setSubmitting(true);
      await onSubmitVerification(cleanId, cleanBroker);
      setEditing(false);
      setSubmittedNotice(true);
    } catch {
      setError('Gagal mengirim data verifikasi. Periksa koneksi lalu coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 dark:bg-[#090909] dark:text-neutral-100 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6 sm:p-8 shadow-2xl">
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-5">
          <div className="flex items-center gap-3">
            <img
              src={BRAND_ASSETS.emblem}
              alt="NMC FX"
              referrerPolicy="no-referrer"
              className="h-10 w-10 rounded-xl bg-black object-contain p-1 border border-neutral-700/60"
            />
            <div>
              <p className="font-display text-base font-extrabold tracking-tight text-neutral-900 dark:text-white">
                NMC FX Jurnal Trading
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Verifikasi ID Member
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 px-3 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>

        {/* Status Banner */}
        {status === 'rejected' ? (
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs">
            <ShieldAlert className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
            <div>
              <p className="font-semibold text-red-700 dark:text-red-300">
                Pengajuan ID Belum Di-ACC Admin
              </p>
              <p className="mt-1 text-red-600/90 dark:text-red-300/90 leading-relaxed">
                {profile.approvalNote ||
                  'ID trading Anda belum terkonfirmasi terdaftar. Silakan periksa kembali ID akun & broker Anda lalu kirim ulang.'}
              </p>
            </div>
          </div>
        ) : hasSubmitted && !editing ? (
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-orange-500/30 bg-orange-500/10 p-4 text-xs">
            <Clock className="h-5 w-5 shrink-0 text-orange-600 dark:text-orange-400 mt-0.5" />
            <div>
              <p className="font-semibold text-orange-700 dark:text-orange-300">
                Menunggu Persetujuan (ACC) Admin NMC FX
              </p>
              <p className="mt-1 text-neutral-600 dark:text-neutral-300 leading-relaxed">
                Tim admin sedang memeriksa apakah ID akun trading Anda sudah terdaftar. Begitu di-ACC, jurnal trading ini akan otomatis terbuka.
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-5">
            <h1 className="font-display text-lg font-bold text-neutral-900 dark:text-white">
              Masukkan ID Trading untuk Di-ACC Admin
            </h1>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              Halo <strong>{profile.displayName}</strong>, masukkan ID akun MT4/MT5 dan broker yang Anda gunakan agar admin NMC FX bisa memverifikasi keanggotaan dan membuka akses jurnal Anda.
            </p>
          </div>
        )}

        {submittedNotice && !editing && status !== 'rejected' && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Data verifikasi berhasil dikirim ke admin NMC FX.</span>
          </div>
        )}

        {/* Form or Submitted Summary */}
        {editing ? (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                ID Akun Trading (MT4 / MT5) *
              </label>
              <input
                type="text"
                maxLength={40}
                required
                value={tradingId}
                onChange={(e) => setTradingId(e.target.value)}
                placeholder="mis. 10293847"
                className="h-11 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-3.5 font-mono text-sm text-neutral-900 dark:text-white focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Nama Broker *
              </label>
              <input
                type="text"
                maxLength={60}
                required
                value={brokerName}
                onChange={(e) => setBrokerName(e.target.value)}
                placeholder="mis. Exness, HFM, XM"
                className="h-11 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-3.5 text-sm text-neutral-900 dark:text-white focus:border-orange-500 focus:outline-none"
              />
            </div>

            {error && (
              <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-600 dark:text-red-400">
                {error}
              </p>
            )}

            <div className="flex items-center gap-3 pt-1">
              {hasSubmitted && status !== 'rejected' && (
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="h-11 rounded-lg border border-neutral-300 dark:border-neutral-700 px-4 text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                >
                  Batal
                </button>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="h-11 flex-1 rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-500 disabled:opacity-60 transition-colors"
              >
                {submitting
                  ? 'Mengirim...'
                  : status === 'rejected'
                    ? 'Ajukan Ulang Verifikasi'
                    : 'Kirim Verifikasi ke Admin'}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#090909] p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-neutral-500 dark:text-neutral-400">Nama / Email</span>
                <span className="font-semibold text-neutral-900 dark:text-white text-right">
                  {profile.displayName} ({profile.email})
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-neutral-200 dark:border-neutral-800 pt-2.5">
                <span className="text-neutral-500 dark:text-neutral-400">ID Akun Trading</span>
                <span className="font-mono font-bold text-neutral-900 dark:text-white">
                  {profile.tradingId}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-neutral-200 dark:border-neutral-800 pt-2.5">
                <span className="text-neutral-500 dark:text-neutral-400">Broker</span>
                <span className="font-semibold text-orange-600 dark:text-orange-400">
                  {profile.brokerName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-neutral-200 dark:border-neutral-800 pt-2.5">
                <span className="text-neutral-500 dark:text-neutral-400">Status</span>
                <span className="font-mono font-bold text-orange-600 dark:text-orange-400">
                  MENUNGGU ACC
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" />
              Ubah ID Akun atau Broker
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
