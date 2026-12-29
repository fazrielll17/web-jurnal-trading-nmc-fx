import { BRAND_ASSETS } from '../../types/trading';
import equityCurveImg from '../../assets/images/showcase_equity_curve_1798536056538.jpg';
import candlestickWinrateImg from '../../assets/images/showcase_candlestick_winrate_1798536056735.jpg';
import probabilityMatrixImg from '../../assets/images/showcase_probability_matrix_1798536056612.jpg';
import multiAccountImg from '../../assets/images/showcase_multi_account_1798536056781.jpg';
import excelReportImg from '../../assets/images/showcase_excel_report_1798536056178.jpg';

export interface ShowcaseSlide {
  id: string;
  indexLabel: string;
  title: string;
  subtitle: string;
  caption: string;
  stageBg: string;
  image: string;
  isLogo?: boolean;
  cropScale: string;
  accentLabel: string;
  ctaLabel: string;
  targetSection: '#simulasi' | '#gabung';
}

export const SHOWCASE_SLIDES: ShowcaseSlide[] = [
  {
    id: 'jurnal',
    indexLabel: '01',
    title: 'JURNAL',
    subtitle: 'Catat entry, exit, SL, TP, dan foto analisa chart.',
    caption: 'Satu ruang kerja presisi untuk mendokumentasikan setiap eksekusi forex, XAUUSD, dan indeks lengkap dengan screenshot analisa.',
    stageBg: '#B8320A',
    image: BRAND_ASSETS.emblem,
    isLogo: true,
    cropScale: 'scale-100',
    accentLabel: 'Pencatatan Presisi',
    ctaLabel: 'Masuk Member',
    targetSection: '#gabung',
  },
  {
    id: 'analitik',
    indexLabel: '02',
    title: 'ANALITIK',
    subtitle: 'Kurva ekuitas dan drawdown terukur real-time.',
    caption: 'Setiap posisi tertutup langsung memperbarui Profit Factor, pertumbuhan saldo, pips bersih, dan drawdown maksimal tanpa hitung manual.',
    stageBg: '#121215',
    image: equityCurveImg,
    cropScale: 'scale-[1.48]',
    accentLabel: 'Kurva Ekuitas',
    ctaLabel: 'Coba Simulasi',
    targetSection: '#simulasi',
  },
  {
    id: 'winrate',
    indexLabel: '03',
    title: 'WINRATE',
    subtitle: 'Baca pola sesi, strategi, dan emosi terbaik Anda.',
    caption: 'Pahami kapan setup NMC FX paling konsisten—dari sesi London dan New York hingga disiplin emosional di setiap entry.',
    stageBg: '#C2410C',
    image: candlestickWinrateImg,
    cropScale: 'scale-[1.18]',
    accentLabel: 'Evaluasi Pola',
    ctaLabel: 'Coba Simulasi',
    targetSection: '#simulasi',
  },
  {
    id: 'probabilitas',
    indexLabel: '04',
    title: 'PROBABILITAS',
    subtitle: 'Proyeksikan peluang profit dan risiko sebelum entry.',
    caption: 'Ukur ekspektansi matematis, winrate impas, dan simulasi skenario 30–100 trade berbasis performa statistik akun Anda sendiri.',
    stageBg: '#1D1512',
    image: probabilityMatrixImg,
    cropScale: 'scale-[1.22]',
    accentLabel: 'Simulasi Statistik',
    ctaLabel: 'Masuk Member',
    targetSection: '#gabung',
  },
  {
    id: 'multi-akun',
    indexLabel: '05',
    title: 'MULTI AKUN',
    subtitle: 'Pisahkan USD, IDR, IDC, dan CENT dengan rapi.',
    caption: 'Kelola banyak akun broker dalam satu login, bedakan gaya Scalping atau Swing, lengkap dengan alur persetujuan admin NMC FX.',
    stageBg: '#9A3412',
    image: multiAccountImg,
    cropScale: 'scale-[1.18]',
    accentLabel: 'Manajemen Modal',
    ctaLabel: 'Masuk Member',
    targetSection: '#gabung',
  },
  {
    id: 'laporan',
    indexLabel: '06',
    title: 'LAPORAN',
    subtitle: 'Ekspor rekap Excel (.xlsx) rapi dalam satu klik.',
    caption: 'Unduh seluruh riwayat transaksi, ringkasan kinerja, dan breakdown strategi ke lembar kerja Excel siap evaluasi mingguan.',
    stageBg: '#090909',
    image: excelReportImg,
    cropScale: 'scale-[1.15]',
    accentLabel: 'Ekspor Rekap',
    ctaLabel: 'Masuk Member',
    targetSection: '#gabung',
  },
];

export const DISCIPLINE_PILLARS = [
  'Pips Otomatis',
  'Risk : Reward',
  'Foto Analisa Chart',
  'Evaluasi Emosi',
  'Multi Akun',
  'Ekspor Excel',
];
