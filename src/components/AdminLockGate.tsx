import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import {
  getAdminLockSetting,
  saveAdminLockSetting,
  StoredAdminLock,
} from '../services/firestoreService';
import {
  createAdminLockHash,
  verifyAdminLockPassword,
} from '../utils/adminLock';
import { AdminTab } from './AdminTab';

interface AdminLockGateProps {
  adminUid: string;
}

const MAX_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;
const MIN_PASSWORD_LENGTH = 4;

export function AdminLockGate({ adminUid }: AdminLockGateProps) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [storedLock, setStoredLock] = useState<StoredAdminLock | null>(null);
  const [unlocked, setUnlocked] = useState(false);

  // Unlock / Setup form state
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Brute-force cooldown state
  const [attempts, setAttempts] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);

  // Change password modal state
  const [changeOpen, setChangeOpen] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmNewPw, setConfirmNewPw] = useState('');
  const [showChangePw, setShowChangePw] = useState(false);
  const [changeBusy, setChangeBusy] = useState(false);
  const [changeError, setChangeError] = useState<string | null>(null);
  const [changeSuccess, setChangeSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    setUnlocked(false);

    void getAdminLockSetting(adminUid)
      .then((setting) => {
        if (!active) return;
        setStoredLock(setting);
      })
      .catch(() => {
        if (!active) return;
        setLoadError(
          'Gagal memeriksa kunci Mode Admin. Pastikan Anda login dengan akun admin terverifikasi.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [adminUid]);

  useEffect(() => {
    if (cooldownUntil <= Date.now()) {
      setSecondsLeft(0);
      return;
    }
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
      setSecondsLeft(remaining);
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (password.length < MIN_PASSWORD_LENGTH) {
      setFormError(`Password minimal ${MIN_PASSWORD_LENGTH} karakter.`);
      return;
    }
    if (password !== confirmPassword) {
      setFormError('Konfirmasi password tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = await createAdminLockHash(password);
      await saveAdminLockSetting(adminUid, payload, true);
      setStoredLock({ uid: adminUid, ...payload });
      setPassword('');
      setConfirmPassword('');
      setUnlocked(true);
    } catch {
      setFormError('Gagal menyimpan password admin. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnlockSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!storedLock) return;
    if (secondsLeft > 0) return;

    setFormError(null);
    if (!password) {
      setFormError('Masukkan password admin terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const ok = await verifyAdminLockPassword(password, storedLock);
      if (ok) {
        setPassword('');
        setAttempts(0);
        setCooldownUntil(0);
        setUnlocked(true);
        return;
      }

      const nextAttempts = attempts + 1;
      setAttempts(nextAttempts);
      setPassword('');
      if (nextAttempts >= MAX_ATTEMPTS) {
        setCooldownUntil(Date.now() + LOCKOUT_SECONDS * 1000);
        setAttempts(0);
        setFormError(
          `Terlalu banyak percobaan salah. Tunggu ${LOCKOUT_SECONDS} detik sebelum mencoba lagi.`,
        );
      } else {
        setFormError(
          `Password admin salah. Sisa percobaan: ${MAX_ATTEMPTS - nextAttempts}.`,
        );
      }
    } catch {
      setFormError('Gagal memverifikasi password admin. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLock = () => {
    setUnlocked(false);
    setPassword('');
    setFormError(null);
    setChangeOpen(false);
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!storedLock) return;
    setChangeError(null);
    setChangeSuccess(null);

    if (!currentPw) {
      setChangeError('Masukkan password admin saat ini.');
      return;
    }
    if (newPw.length < MIN_PASSWORD_LENGTH) {
      setChangeError(`Password baru minimal ${MIN_PASSWORD_LENGTH} karakter.`);
      return;
    }
    if (newPw !== confirmNewPw) {
      setChangeError('Konfirmasi password baru tidak cocok.');
      return;
    }

    setChangeBusy(true);
    try {
      const valid = await verifyAdminLockPassword(currentPw, storedLock);
      if (!valid) {
        setChangeError('Password saat ini tidak sesuai.');
        return;
      }
      const nextHash = await createAdminLockHash(newPw);
      await saveAdminLockSetting(adminUid, nextHash, false);
      setStoredLock({ uid: adminUid, ...nextHash });
      setCurrentPw('');
      setNewPw('');
      setConfirmNewPw('');
      setChangeSuccess('Password Mode Admin berhasil diperbarui.');
      window.setTimeout(() => {
        setChangeOpen(false);
        setChangeSuccess(null);
      }, 1000);
    } catch {
      setChangeError('Gagal mengubah password admin. Silakan coba lagi.');
    } finally {
      setChangeBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-8">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-300 dark:border-neutral-700 border-t-orange-500" />
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Memeriksa kunci keamanan Mode Admin...
          </p>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-600 dark:text-red-400">
        {loadError}
      </div>
    );
  }

  if (!unlocked) {
    const isSetup = storedLock === null;
    return (
      <div className="mx-auto max-w-md py-6">
        <div className="rounded-2xl border border-orange-500/30 bg-white dark:bg-[#141416] p-6 sm:p-8 shadow-xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-orange-600 text-white">
            {isSetup ? <KeyRound className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
          </div>

          <h2 className="mt-4 text-center font-display text-lg font-bold text-neutral-900 dark:text-white">
            {isSetup ? 'Atur Password Mode Admin' : 'Mode Admin Terkunci'}
          </h2>
          <p className="mt-1.5 text-center text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
            {isSetup
              ? 'Buat password/PIN kunci Mode Admin pertama kali. Password disimpan terenkripsi di database dan tidak dapat dilihat member.'
              : 'Masukkan password admin untuk mengakses data ID MT4/MT5, broker, dan persetujuan jurnal member.'}
          </p>

          <form
            onSubmit={isSetup ? handleSetupSubmit : handleUnlockSubmit}
            className="mt-6 space-y-4"
          >
            <div>
              <label
                htmlFor="admin-lock-pw"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
              >
                {isSetup ? 'Password / PIN Admin Baru' : 'Password / PIN Admin'}
              </label>
              <div className="relative mt-1.5">
                <input
                  id="admin-lock-pw"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="off"
                  autoFocus
                  disabled={submitting || secondsLeft > 0}
                  placeholder={isSetup ? 'Masukkan minimal 4 karakter' : 'Masukkan password admin'}
                  className="h-11 w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] pl-3.5 pr-11 text-sm font-mono text-neutral-900 dark:text-white focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {isSetup && (
              <div>
                <label
                  htmlFor="admin-lock-pw-confirm"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
                >
                  Konfirmasi Password Admin
                </label>
                <input
                  id="admin-lock-pw-confirm"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="off"
                  disabled={submitting}
                  placeholder="Ulangi password yang sama"
                  className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-3.5 text-sm font-mono text-neutral-900 dark:text-white focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
              </div>
            )}

            {formError && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                {formError}
              </div>
            )}

            {secondsLeft > 0 && (
              <div className="rounded-lg border border-orange-500/30 bg-orange-500/10 px-3 py-2 text-xs font-medium text-orange-600 dark:text-orange-400">
                Akses dikunci sementara ({secondsLeft} detik).
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || secondsLeft > 0}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 text-sm font-semibold text-white hover:bg-orange-500 disabled:opacity-60 transition-colors"
            >
              <ShieldCheck className="h-4 w-4" />
              {submitting
                ? 'Memproses...'
                : isSetup
                  ? 'Simpan Password & Buka Admin'
                  : 'Buka Mode Admin'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <>
      <AdminTab
        currentAdminUid={adminUid}
        onLock={handleLock}
        onChangePassword={() => {
          setChangeError(null);
          setChangeSuccess(null);
          setCurrentPw('');
          setNewPw('');
          setConfirmNewPw('');
          setChangeOpen(true);
        }}
      />

      {changeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={() => !changeBusy && setChangeOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-neutral-900 dark:text-white">
                Ganti Password Mode Admin
              </h3>
              <button
                type="button"
                onClick={() => setChangeOpen(false)}
                disabled={changeBusy}
                aria-label="Tutup dialog"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Password Saat Ini
                </label>
                <div className="relative mt-1">
                  <input
                    type={showChangePw ? 'text' : 'password'}
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    autoComplete="off"
                    className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] pl-3 pr-10 text-sm font-mono text-neutral-900 dark:text-white focus:border-orange-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowChangePw((prev) => !prev)}
                    aria-label={showChangePw ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-neutral-500"
                  >
                    {showChangePw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Password Baru (min. 4 karakter)
                </label>
                <input
                  type={showChangePw ? 'text' : 'password'}
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  autoComplete="off"
                  className="mt-1 h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-3 text-sm font-mono text-neutral-900 dark:text-white focus:border-orange-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Konfirmasi Password Baru
                </label>
                <input
                  type={showChangePw ? 'text' : 'password'}
                  value={confirmNewPw}
                  onChange={(e) => setConfirmNewPw(e.target.value)}
                  autoComplete="off"
                  className="mt-1 h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-3 text-sm font-mono text-neutral-900 dark:text-white focus:border-orange-500 focus:outline-none"
                />
              </div>

              {changeError && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                  {changeError}
                </div>
              )}

              {changeSuccess && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-400">
                  {changeSuccess}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setChangeOpen(false)}
                  disabled={changeBusy}
                  className="h-9 rounded-lg border border-neutral-300 dark:border-neutral-700 px-3.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={changeBusy}
                  className="h-9 rounded-lg bg-orange-600 px-4 text-xs font-semibold text-white hover:bg-orange-500 disabled:opacity-60"
                >
                  {changeBusy ? 'Menyimpan...' : 'Simpan Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
