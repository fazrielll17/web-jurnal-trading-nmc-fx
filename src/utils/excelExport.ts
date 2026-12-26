import ExcelJS from 'exceljs';
import {
  AdminAccountRow,
  AdminMemberRow,
  BreakdownStat,
  DisplayCurrency,
  TradeEntry,
  TradingAccount,
} from '../types/trading';
import {
  buildBreakdown,
  calculateDashboardStats,
  calculateProbabilityMetrics,
} from './calculations';

// NMC FX Brand Palette (ARGB)
const CLR = {
  black: 'FF111111',
  dark: 'FF1F1F23',
  orange: 'FFEA580C',
  orangeSoft: 'FFFFF7ED',
  orangeBorder: 'FFFDBA74',
  white: 'FFFFFFFF',
  grayBg: 'FFF8FAFC',
  zebra: 'FFF9FAFB',
  border: 'FFE2E8F0',
  borderDark: 'FFCBD5E1',
  text: 'FF0F172A',
  muted: 'FF64748B',
  greenText: 'FF047857',
  greenBg: 'FFECFDF5',
  redText: 'FFB91C1C',
  redBg: 'FFFEF2F2',
  amberText: 'FFB45309',
  amberBg: 'FFFFFBEB',
  skyText: 'FF0369A1',
  skyBg: 'FFF0F9FF',
};

function getMoneyFormat(currency: DisplayCurrency): string {
  if (currency === 'IDR') return '"Rp"#,##0;-"Rp"#,##0;"Rp"0';
  if (currency === 'IDC') return '#,##0" IDC";-#,##0" IDC";0" IDC"';
  if (currency === 'CENT') return '#,##0.00" ¢";-#,##0.00" ¢";0" ¢"';
  return '$#,##0.00;-$#,##0.00;$0.00';
}

function thinBorder(color = CLR.border): Partial<ExcelJS.Borders> {
  return {
    top: { style: 'thin', color: { argb: color } },
    bottom: { style: 'thin', color: { argb: color } },
    left: { style: 'thin', color: { argb: color } },
    right: { style: 'thin', color: { argb: color } },
  };
}

function styleBanner(
  ws: ExcelJS.Worksheet,
  lastCol: string,
  title: string,
  subtitle: string,
  metaLine: string,
) {
  ws.mergeCells(`A1:${lastCol}1`);
  const c1 = ws.getCell('A1');
  c1.value = title;
  c1.font = { name: 'Calibri', size: 18, bold: true, color: { argb: CLR.white } };
  c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CLR.black } };
  c1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 36;

  ws.mergeCells(`A2:${lastCol}2`);
  const c2 = ws.getCell('A2');
  c2.value = subtitle;
  c2.font = { name: 'Calibri', size: 11, bold: true, color: { argb: CLR.white } };
  c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CLR.orange } };
  c2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(2).height = 24;

  ws.mergeCells(`A3:${lastCol}3`);
  const c3 = ws.getCell('A3');
  c3.value = metaLine;
  c3.font = { name: 'Calibri', size: 10, italic: true, color: { argb: CLR.text } };
  c3.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CLR.orangeSoft } };
  c3.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };
  c3.border = { bottom: { style: 'medium', color: { argb: CLR.orange } } };
  ws.getRow(3).height = 24;

  ws.getRow(4).height = 10;
}

function writeBreakdownTable(
  ws: ExcelJS.Worksheet,
  startRow: number,
  title: string,
  rows: BreakdownStat[],
  currencyFmt: string,
): number {
  let r = startRow;
  ws.mergeCells(`A${r}:G${r}`);
  const titleCell = ws.getCell(`A${r}`);
  titleCell.value = title;
  titleCell.font = { name: 'Calibri', size: 12, bold: true, color: { argb: CLR.white } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CLR.dark } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(r).height = 24;
  r += 1;

  const headers = ['Kategori', 'Total Trade', 'Win', 'Loss', 'Winrate (%)', 'Avg RR', 'Net P/L'];
  const headerRow = ws.getRow(r);
  headerRow.values = headers;
  headerRow.height = 22;
  headers.forEach((_, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: CLR.text } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CLR.orangeSoft } };
    cell.border = thinBorder(CLR.orangeBorder);
    cell.alignment = {
      vertical: 'middle',
      horizontal: idx === 0 ? 'left' : 'right',
    };
  });
  r += 1;

  if (rows.length === 0) {
    ws.mergeCells(`A${r}:G${r}`);
    const emptyCell = ws.getCell(`A${r}`);
    emptyCell.value = 'Belum ada transaksi closed.';
    emptyCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: CLR.muted } };
    emptyCell.alignment = { vertical: 'middle', horizontal: 'center' };
    emptyCell.border = thinBorder();
    ws.getRow(r).height = 22;
    return r + 2;
  }

  rows.forEach((item, i) => {
    const row = ws.getRow(r);
    row.values = [
      item.label,
      item.trades,
      item.wins,
      item.losses,
      item.winrate / 100,
      item.avgRR,
      item.netPnl,
    ];
    row.height = 20;
    const bg = i % 2 === 1 ? CLR.zebra : CLR.white;

    for (let col = 1; col <= 7; col++) {
      const cell = row.getCell(col);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.border = thinBorder();
      cell.font = { name: 'Calibri', size: 10, color: { argb: CLR.text } };
      cell.alignment = {
        vertical: 'middle',
        horizontal: col === 1 ? 'left' : 'right',
      };
    }

    row.getCell(5).numFmt = '0.0%';
    row.getCell(6).numFmt = '0.00"R"';
    const pnlCell = row.getCell(7);
    pnlCell.numFmt = currencyFmt;
    pnlCell.font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: {
        argb:
          item.netPnl > 0 ? CLR.greenText : item.netPnl < 0 ? CLR.redText : CLR.muted,
      },
    };
    r += 1;
  });

  return r + 1;
}

export async function exportTradesToExcel(
  trades: TradeEntry[],
  account: TradingAccount,
  usdToIdrRate = 16200,
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'NMC FX Jurnal Trading';
  wb.created = new Date();

  const currency: DisplayCurrency = account.currency || 'USD';
  const currencyFmt = getMoneyFormat(currency);
  const stats = calculateDashboardStats(trades, account.startingBalance);
  const riskPct = Math.min(3, Math.max(0.5, Number((account.maxDailyLossPct / 2).toFixed(1)) || 1));
  const prob = calculateProbabilityMetrics(stats, riskPct);

  const exportDate = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const noteText = account.notes?.trim() ? ` | Catatan: ${account.notes.trim()}` : '';
  const metaLine = `Akun: ${account.name}  |  Mata Uang: ${currency}  |  Tipe Akun: ${account.tradingStyle.toUpperCase()}${noteText}  |  Diekspor: ${exportDate}`;

  // ===========================================================================
  // SHEET 1: RINGKASAN & PROBABILITAS
  // ===========================================================================
  const wsSummary = wb.addWorksheet('Ringkasan & Probabilitas', {
    views: [{ showGridLines: false }],
    pageSetup: {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });
  wsSummary.columns = [
    { width: 24 },
    { width: 20 },
    { width: 4 },
    { width: 24 },
    { width: 20 },
    { width: 4 },
    { width: 24 },
  ];

  styleBanner(
    wsSummary,
    'G',
    'NMC FX — LAPORAN JURNAL & PROBABILITAS TRADING',
    `Ringkasan Performa Akun ${account.tradingStyle} (${account.name})`,
    metaLine,
  );

  // KPI Card Blocks (2 rows of 3 KPI pairs)
  const kpiCards: Array<{
    colStart: string;
    colEnd: string;
    row: number;
    label: string;
    value: string | number;
    numFmt?: string;
    color?: string;
    bg?: string;
  }> = [
    {
      colStart: 'A',
      colEnd: 'B',
      row: 5,
      label: 'PROFIT / LOSS BERSIH',
      value: stats.netPnl,
      numFmt: currencyFmt,
      color: stats.netPnl >= 0 ? CLR.greenText : CLR.redText,
      bg: stats.netPnl >= 0 ? CLR.greenBg : CLR.redBg,
    },
    {
      colStart: 'D',
      colEnd: 'E',
      row: 5,
      label: 'WINRATE KESELURUHAN',
      value: stats.winrate / 100,
      numFmt: '0.0%',
      color: CLR.text,
      bg: CLR.grayBg,
    },
    {
      colStart: 'G',
      colEnd: 'G',
      row: 5,
      label: 'EKUITAS SAAT INI',
      value: stats.currentBalance,
      numFmt: currencyFmt,
      color: CLR.orange,
      bg: CLR.orangeSoft,
    },
    {
      colStart: 'A',
      colEnd: 'B',
      row: 8,
      label: 'PROFIT FACTOR',
      value: stats.profitFactor >= 99 ? 'Tak Terhingga' : stats.profitFactor,
      numFmt: stats.profitFactor >= 99 ? undefined : '0.00',
      color: CLR.text,
      bg: CLR.grayBg,
    },
    {
      colStart: 'D',
      colEnd: 'E',
      row: 8,
      label: 'TOTAL PIPS / AVG RR',
      value: `${stats.totalPips > 0 ? '+' : ''}${stats.totalPips.toFixed(1)} pips  |  ${stats.avgRR.toFixed(2)}R`,
      color: CLR.text,
      bg: CLR.grayBg,
    },
    {
      colStart: 'G',
      colEnd: 'G',
      row: 8,
      label: 'MAX DRAWDOWN',
      value: stats.maxDrawdownPct / 100,
      numFmt: '0.00%',
      color: stats.maxDrawdownPct > 10 ? CLR.redText : CLR.text,
      bg: CLR.grayBg,
    },
  ];

  kpiCards.forEach((card) => {
    if (card.colStart !== card.colEnd) {
      wsSummary.mergeCells(`${card.colStart}${card.row}:${card.colEnd}${card.row}`);
      wsSummary.mergeCells(`${card.colStart}${card.row + 1}:${card.colEnd}${card.row + 1}`);
    }
    const labelCell = wsSummary.getCell(`${card.colStart}${card.row}`);
    labelCell.value = card.label;
    labelCell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: CLR.muted } };
    labelCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: card.bg || CLR.grayBg } };
    labelCell.alignment = { vertical: 'middle', horizontal: 'center' };
    labelCell.border = {
      top: { style: 'medium', color: { argb: CLR.orange } },
      left: { style: 'thin', color: { argb: CLR.borderDark } },
      right: { style: 'thin', color: { argb: CLR.borderDark } },
    };

    const valCell = wsSummary.getCell(`${card.colStart}${card.row + 1}`);
    valCell.value = card.value;
    if (card.numFmt) valCell.numFmt = card.numFmt;
    valCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: card.color || CLR.text } };
    valCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: card.bg || CLR.grayBg } };
    valCell.alignment = { vertical: 'middle', horizontal: 'center' };
    valCell.border = {
      bottom: { style: 'thin', color: { argb: CLR.borderDark } },
      left: { style: 'thin', color: { argb: CLR.borderDark } },
      right: { style: 'thin', color: { argb: CLR.borderDark } },
    };

    wsSummary.getRow(card.row).height = 20;
    wsSummary.getRow(card.row + 1).height = 28;
    wsSummary.getRow(card.row + 2).height = 10;
  });

  // Left Table: Ringkasan Akun & Statistik
  wsSummary.mergeCells('A11:B11');
  const hLeft = wsSummary.getCell('A11');
  hLeft.value = 'INFORMASI & RINGKASAN AKUN';
  hLeft.font = { name: 'Calibri', size: 11, bold: true, color: { argb: CLR.white } };
  hLeft.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CLR.black } };
  hLeft.alignment = { vertical: 'middle', indent: 1 };
  wsSummary.getRow(11).height = 24;

  const infoRows: Array<[string, string | number, string?]> = [
    ['Nama Akun', account.name],
    ['Tipe Akun / Gaya', account.tradingStyle],
    ['Catatan Akun', account.notes?.trim() || '-'],
    ['Mata Uang Modal', currency],
    ['Modal Awal', account.startingBalance, currencyFmt],
    ['Target Profit Bulanan', account.monthlyTarget, currencyFmt],
    ['Batas Rugi Harian', account.maxDailyLossPct / 100, '0.0%'],
    ['Total Transaksi', stats.totalTrades],
    ['Win / Loss / BE / Open', `${stats.wins}W / ${stats.losses}L / ${stats.breakevens}BE / ${stats.openTrades} Open`],
    ['Max Consecutive Profit', `${stats.maxConsecutiveWins}x Win`],
    ['Max Consecutive Loss', `${stats.maxConsecutiveLosses}x Loss`],
    ['Streak Berjalan Saat Ini', stats.currentStreak.count > 0 ? `${stats.currentStreak.count}x ${stats.currentStreak.type}` : '-'],
    ['Total Pips', stats.totalPips, '+0.0;-0.0;0.0'],
    ['Rata-rata Pips / Trade', stats.avgPips, '+0.0;-0.0;0.0'],
    ['Pips Win / Pips Loss', `${stats.totalWinPips > 0 ? '+' : ''}${stats.totalWinPips.toFixed(1)} / ${stats.totalLossPips.toFixed(1)}`],
    ['Rata-rata Win', stats.avgWin, currencyFmt],
    ['Rata-rata Loss', -stats.avgLoss, currencyFmt],
    ['Trade Terbaik', stats.bestTrade, currencyFmt],
    ['Trade Terburuk', stats.worstTrade, currencyFmt],
  ];

  infoRows.forEach(([label, val, fmt], idx) => {
    const r = 12 + idx;
    const bg = idx % 2 === 1 ? CLR.zebra : CLR.white;
    const cLabel = wsSummary.getCell(`A${r}`);
    const cVal = wsSummary.getCell(`B${r}`);
    cLabel.value = label;
    cLabel.font = { name: 'Calibri', size: 10, color: { argb: CLR.muted } };
    cLabel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    cLabel.border = thinBorder();
    cLabel.alignment = { vertical: 'middle', indent: 1 };

    cVal.value = val;
    if (fmt) cVal.numFmt = fmt;
    cVal.font = { name: 'Calibri', size: 10, bold: true, color: { argb: CLR.text } };
    cVal.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    cVal.border = thinBorder();
    cVal.alignment = { vertical: 'middle', horizontal: 'right', wrapText: true };
    wsSummary.getRow(r).height = 20;
  });

  // Right Table: Analisis Probabilitas & Losing Streak
  wsSummary.mergeCells('D11:E11');
  const hMid = wsSummary.getCell('D11');
  hMid.value = 'ANALISIS PROBABILITAS & EDGE';
  hMid.font = { name: 'Calibri', size: 11, bold: true, color: { argb: CLR.white } };
  hMid.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CLR.orange } };
  hMid.alignment = { vertical: 'middle', indent: 1 };

  const probRows: Array<[string, string | number, string?]> = [
    ['Status Keunggulan', prob.edgeStatus],
    ['Kepercayaan Sampel', `${prob.sampleConfidence} (${prob.sampleSize} trade)`],
    ['Probabilitas Win', prob.winProbability / 100, '0.0%'],
    ['Probabilitas Loss', prob.lossProbability / 100, '0.0%'],
    ['Probabilitas BE', prob.beProbability / 100, '0.0%'],
    ['Payoff Ratio (Avg W/L)', `1 : ${prob.payoffRatio.toFixed(2)}`],
    ['Winrate Minimal Impas', prob.breakevenWinrate / 100, '0.0%'],
    ['Edge Statistik', prob.edgePct / 100, '+0.0%;-0.0%;0.0%'],
    ['Expectancy per Trade (R)', prob.expectancyR, '+0.00"R";-0.00"R";0.00"R"'],
    ['Expectancy per Trade', prob.expectancyMoney, currencyFmt],
    ['Half-Kelly Risk Aman', prob.halfKellyPct / 100, '0.00%'],
    ['Kurs USD/IDR Ref', usdToIdrRate, '"Rp"#,##0'],
  ];

  probRows.forEach(([label, val, fmt], idx) => {
    const r = 12 + idx;
    const bg = idx % 2 === 1 ? CLR.zebra : CLR.white;
    const cLabel = wsSummary.getCell(`D${r}`);
    const cVal = wsSummary.getCell(`E${r}`);
    cLabel.value = label;
    cLabel.font = { name: 'Calibri', size: 10, color: { argb: CLR.muted } };
    cLabel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    cLabel.border = thinBorder();
    cLabel.alignment = { vertical: 'middle', indent: 1 };

    cVal.value = val;
    if (fmt) cVal.numFmt = fmt;
    cVal.font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: {
        argb:
          label === 'Status Keunggulan'
            ? prob.edgeStatus === 'Edge Positif'
              ? CLR.greenText
              : prob.edgeStatus === 'Edge Negatif'
                ? CLR.redText
                : CLR.orange
            : CLR.text,
      },
    };
    cVal.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    cVal.border = thinBorder();
    cVal.alignment = { vertical: 'middle', horizontal: 'right' };
  });

  // Far Right Table: Probabilitas Loss Beruntun
  const hStreak = wsSummary.getCell('G11');
  hStreak.value = 'RISIKO LOSS BERUNTUN';
  hStreak.font = { name: 'Calibri', size: 11, bold: true, color: { argb: CLR.white } };
  hStreak.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CLR.dark } };
  hStreak.alignment = { vertical: 'middle', horizontal: 'center' };

  prob.losingStreaks.forEach((s, idx) => {
    const r = 12 + idx;
    const bg = idx % 2 === 1 ? CLR.zebra : CLR.white;
    const cell = wsSummary.getCell(`G${r}`);
    cell.value = `${s.streak}x Loss: ${s.probabilityPct.toFixed(2)}% (DD -${s.estimatedDrawdownPct.toFixed(1)}%)`;
    cell.font = { name: 'Calibri', size: 9.5, color: { argb: s.streak <= 3 ? CLR.redText : CLR.text } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    cell.border = thinBorder();
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  // ===========================================================================
  // SHEET 2: LOG JURNAL TRADING
  // ===========================================================================
  const wsLog = wb.addWorksheet('Log Jurnal Trading', {
    views: [{ state: 'frozen', ySplit: 5, showGridLines: true }],
    pageSetup: {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  const logHeaders = [
    'No',
    'Tanggal',
    'Pair',
    'Arah',
    'Lot',
    'Entry',
    'Exit',
    'Stop Loss',
    'Take Profit',
    'Pips',
    `Net P/L (${currency})`,
    'R-Multiple',
    'Hasil',
    'Sesi',
    'Strategi',
    'Emosi',
    'Catatan Evaluasi',
  ];

  wsLog.columns = [
    { width: 6 },
    { width: 13 },
    { width: 11 },
    { width: 8 },
    { width: 8 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 10 },
    { width: 17 },
    { width: 12 },
    { width: 9 },
    { width: 12 },
    { width: 20 },
    { width: 15 },
    { width: 38 },
  ];

  styleBanner(
    wsLog,
    'Q',
    'LOG JURNAL TRADING NMC FX',
    `Daftar Lengkap Transaksi — ${account.name} (${currency} · ${account.tradingStyle})`,
    metaLine,
  );

  const headerRow = wsLog.getRow(5);
  headerRow.values = logHeaders;
  headerRow.height = 26;
  logHeaders.forEach((_, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: CLR.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CLR.black } };
    cell.border = thinBorder(CLR.dark);
    cell.alignment = {
      vertical: 'middle',
      horizontal: idx === 16 || idx === 14 ? 'left' : 'center',
      wrapText: true,
    };
  });

  const sortedTrades = [...trades].sort((a, b) => a.tradeDate.localeCompare(b.tradeDate));

  sortedTrades.forEach((t, idx) => {
    const r = 6 + idx;
    const row = wsLog.getRow(r);
    row.values = [
      idx + 1,
      t.tradeDate,
      t.pair,
      t.direction,
      t.lotSize,
      t.entryPrice,
      t.exitPrice > 0 ? t.exitPrice : null,
      t.stopLoss > 0 ? t.stopLoss : null,
      t.takeProfit > 0 ? t.takeProfit : null,
      t.outcome === 'OPEN' ? null : t.pips,
      t.outcome === 'OPEN' ? null : t.netPnl,
      t.rrRatio !== 0 ? t.rrRatio : null,
      t.outcome,
      t.session,
      t.strategy,
      t.emotion,
      t.notes || '',
    ];
    row.height = 21;
    const bg = idx % 2 === 1 ? CLR.zebra : CLR.white;

    for (let col = 1; col <= 17; col++) {
      const cell = row.getCell(col);
      cell.font = { name: 'Calibri', size: 10, color: { argb: CLR.text } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.border = thinBorder();
      cell.alignment = {
        vertical: 'middle',
        horizontal:
          col === 1 || col === 2 || col === 3 || col === 4 || col === 13 || col === 14
            ? 'center'
            : col >= 5 && col <= 12
              ? 'right'
              : 'left',
        wrapText: col === 17,
      };
    }

    // Specific number formats
    row.getCell(3).font = { name: 'Calibri', size: 10, bold: true, color: { argb: CLR.text } };
    row.getCell(4).font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: { argb: t.direction === 'BUY' ? CLR.greenText : CLR.redText },
    };
    row.getCell(5).numFmt = '0.00';
    row.getCell(6).numFmt = t.pair.includes('JPY') || t.pair.includes('XAG') ? '0.000' : t.pair.includes('XAU') || t.pair.includes('BTC') || t.pair.includes('US30') || t.pair.includes('NAS') ? '0.00' : '0.00000';
    row.getCell(7).numFmt = row.getCell(6).numFmt;
    row.getCell(8).numFmt = row.getCell(6).numFmt;
    row.getCell(9).numFmt = row.getCell(6).numFmt;
    row.getCell(10).numFmt = '+0.0;-0.0;0.0';
    row.getCell(11).numFmt = currencyFmt;
    row.getCell(11).font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: {
        argb: t.netPnl > 0 ? CLR.greenText : t.netPnl < 0 ? CLR.redText : CLR.muted,
      },
    };
    row.getCell(12).numFmt = '+0.00"R";-0.00"R";0.00"R"';

    const outcomeCell = row.getCell(13);
    outcomeCell.font = {
      name: 'Calibri',
      size: 9.5,
      bold: true,
      color: {
        argb:
          t.outcome === 'WIN'
            ? CLR.greenText
            : t.outcome === 'LOSS'
              ? CLR.redText
              : t.outcome === 'BE'
                ? CLR.amberText
                : CLR.skyText,
      },
    };
    outcomeCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: {
        argb:
          t.outcome === 'WIN'
            ? CLR.greenBg
            : t.outcome === 'LOSS'
              ? CLR.redBg
              : t.outcome === 'BE'
                ? CLR.amberBg
                : CLR.skyBg,
      },
    };
  });

  // Live Excel Summary Total Row
  if (sortedTrades.length > 0) {
    const firstDataRow = 6;
    const lastDataRow = 5 + sortedTrades.length;
    const totalRowIdx = lastDataRow + 1;
    const totalRow = wsLog.getRow(totalRowIdx);
    wsLog.mergeCells(`A${totalRowIdx}:D${totalRowIdx}`);
    totalRow.getCell(1).value = `TOTAL / RANGKUMAN (${sortedTrades.length} Trade)`;
    totalRow.getCell(5).value = { formula: `SUM(E${firstDataRow}:E${lastDataRow})` };
    totalRow.getCell(10).value = { formula: `SUM(J${firstDataRow}:J${lastDataRow})` };
    totalRow.getCell(11).value = { formula: `SUM(K${firstDataRow}:K${lastDataRow})` };
    totalRow.getCell(12).value = { formula: `IFERROR(AVERAGE(L${firstDataRow}:L${lastDataRow}),0)` };
    totalRow.getCell(13).value = `${stats.winrate.toFixed(1)}% WR`;
    totalRow.height = 25;

    for (let col = 1; col <= 17; col++) {
      const cell = totalRow.getCell(col);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CLR.orangeSoft } };
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: CLR.text } };
      cell.border = {
        top: { style: 'medium', color: { argb: CLR.orange } },
        bottom: { style: 'double', color: { argb: CLR.black } },
        left: { style: 'thin', color: { argb: CLR.borderDark } },
        right: { style: 'thin', color: { argb: CLR.borderDark } },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: col === 1 ? 'left' : col === 13 ? 'center' : 'right',
        indent: col === 1 ? 1 : 0,
      };
    }

    totalRow.getCell(5).numFmt = '0.00';
    totalRow.getCell(10).numFmt = '+0.0;-0.0;0.0';
    totalRow.getCell(11).numFmt = currencyFmt;
    totalRow.getCell(11).font = {
      name: 'Calibri',
      size: 10.5,
      bold: true,
      color: { argb: stats.netPnl >= 0 ? CLR.greenText : CLR.redText },
    };
    totalRow.getCell(12).numFmt = '+0.00"R";-0.00"R";0.00"R"';
  }

  wsLog.autoFilter = {
    from: { row: 5, column: 1 },
    to: { row: Math.max(5, 5 + sortedTrades.length), column: 17 },
  };

  // ===========================================================================
  // SHEET 3: ANALITIK PAIR & STRATEGI
  // ===========================================================================
  const wsAnalytics = wb.addWorksheet('Analitik Pair & Strategi', {
    views: [{ showGridLines: false }],
    pageSetup: {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });
  wsAnalytics.columns = [
    { width: 26 },
    { width: 14 },
    { width: 10 },
    { width: 10 },
    { width: 15 },
    { width: 13 },
    { width: 20 },
  ];

  styleBanner(
    wsAnalytics,
    'G',
    'ANALITIK PERFORMA NMC FX',
    `Evaluasi Pair, Strategi, Sesi Trading & Psikologi — ${account.name} (${account.tradingStyle})`,
    metaLine,
  );

  let nextRow = 5;
  nextRow = writeBreakdownTable(
    wsAnalytics,
    nextRow,
    'PERFORMA PER PAIR',
    buildBreakdown(trades, (t) => t.pair),
    currencyFmt,
  );
  nextRow = writeBreakdownTable(
    wsAnalytics,
    nextRow,
    'PERFORMA PER STRATEGI / SETUP',
    buildBreakdown(trades, (t) => t.strategy),
    currencyFmt,
  );
  nextRow = writeBreakdownTable(
    wsAnalytics,
    nextRow,
    'PERFORMA PER SESI TRADING',
    buildBreakdown(trades, (t) => t.session),
    currencyFmt,
  );
  writeBreakdownTable(
    wsAnalytics,
    nextRow,
    'ANALISIS PSIKOLOGI & EMOSI',
    buildBreakdown(trades, (t) => t.emotion),
    currencyFmt,
  );

  // Generate & Trigger Browser Download
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  const slug = account.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'nmc-fx';
  link.href = url;
  link.download = `NMC-FX-${slug}-${account.tradingStyle}-${today}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportAdminDirectoryToExcel(
  rows: AdminAccountRow[],
  members: AdminMemberRow[] = [],
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'NMC FX Admin Panel';
  wb.created = new Date();

  const todayLabel = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  // Sheet 1: Persetujuan Member (ACC)
  if (members.length > 0) {
    const wsAcc = wb.addWorksheet('Persetujuan Member (ACC)', {
      views: [{ state: 'frozen', ySplit: 5, showGridLines: true }],
      pageSetup: {
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
      },
    });
    wsAcc.columns = [
      { width: 6 },
      { width: 24 },
      { width: 28 },
      { width: 18 },
      { width: 18 },
      { width: 16 },
      { width: 10 },
      { width: 32 },
    ];
    const pendingCnt = members.filter((m) => m.approvalStatus === 'pending').length;
    const approvedCnt = members.filter((m) => m.approvalStatus === 'approved').length;
    styleBanner(
      wsAcc,
      'H',
      'NMC FX — PERSETUJUAN MEMBER (ACC JURNAL)',
      'Daftar Status Verifikasi ID & Broker Member',
      `Total Member: ${members.length}  |  Menunggu ACC: ${pendingCnt}  |  Sudah ACC: ${approvedCnt}  |  Diekspor: ${todayLabel}`,
    );

    const accHeaders = [
      'No',
      'Nama Member',
      'Email Member',
      'ID Akun (MT4/MT5)',
      'Broker',
      'Status ACC',
      'Jml Akun',
      'Catatan Admin',
    ];
    const accHeaderRow = wsAcc.getRow(5);
    accHeaderRow.values = accHeaders;
    accHeaderRow.height = 25;
    accHeaders.forEach((_, idx) => {
      const cell = accHeaderRow.getCell(idx + 1);
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: CLR.white } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CLR.black } };
      cell.border = thinBorder(CLR.dark);
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    members.forEach((m, idx) => {
      const r = 6 + idx;
      const xlRow = wsAcc.getRow(r);
      const statusLabel =
        m.approvalStatus === 'approved'
          ? 'SUDAH ACC'
          : m.approvalStatus === 'rejected'
            ? 'DITOLAK'
            : 'MENUNGGU ACC';
      xlRow.values = [
        idx + 1,
        m.displayName,
        m.email,
        m.tradingId || 'Belum diisi',
        m.brokerName || 'Belum diisi',
        statusLabel,
        m.accountCount,
        m.approvalNote || '-',
      ];
      xlRow.height = 20;
      const bg = idx % 2 === 1 ? CLR.zebra : CLR.white;
      for (let col = 1; col <= 8; col++) {
        const cell = xlRow.getCell(col);
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        cell.border = thinBorder();
        cell.font = { name: 'Calibri', size: 10, color: { argb: CLR.text } };
        cell.alignment = {
          vertical: 'middle',
          horizontal: col === 1 || col === 6 || col === 7 ? 'center' : 'left',
          wrapText: col === 8,
        };
      }
      const statusCell = xlRow.getCell(6);
      statusCell.font = {
        name: 'Calibri',
        size: 9.5,
        bold: true,
        color: {
          argb:
            m.approvalStatus === 'approved'
              ? CLR.greenText
              : m.approvalStatus === 'rejected'
                ? CLR.redText
                : CLR.orange,
        },
      };
      statusCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: {
          argb:
            m.approvalStatus === 'approved'
              ? CLR.greenBg
              : m.approvalStatus === 'rejected'
                ? CLR.redBg
                : CLR.orangeSoft,
        },
      };
    });

    wsAcc.autoFilter = {
      from: { row: 5, column: 1 },
      to: { row: Math.max(5, 5 + members.length), column: 8 },
    };
  }

  // Sheet 2: Data ID & Broker Member (Semua Akun Trading)
  const ws = wb.addWorksheet('Data ID & Broker Member', {
    views: [{ state: 'frozen', ySplit: 5, showGridLines: true }],
    pageSetup: {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  ws.columns = [
    { width: 6 },
    { width: 22 },
    { width: 26 },
    { width: 22 },
    { width: 18 },
    { width: 18 },
    { width: 12 },
    { width: 10 },
    { width: 16 },
    { width: 16 },
    { width: 28 },
    { width: 24 },
  ];

  const totalComplete = rows.filter((r) => r.accountNumber && r.broker).length;
  const totalPendingAcc = rows.filter((r) => r.approvalStatus === 'pending').length;
  styleBanner(
    ws,
    'L',
    'NMC FX — DATA ID & BROKER MEMBER (ADMIN)',
    'Rekap Verifikasi Akun Trading Seluruh Member',
    `Total Akun: ${rows.length}  |  Menunggu ACC: ${totalPendingAcc}  |  Lengkap (ID & Broker): ${totalComplete}  |  Diekspor: ${todayLabel}`,
  );

  const headers = [
    'No',
    'Nama Member',
    'Email Member',
    'Nama Akun',
    'ID Akun (MT4/MT5)',
    'Broker',
    'Tipe Akun',
    'Mata Uang',
    'Modal Awal',
    'Status ACC',
    'Catatan Akun',
    'Catatan Admin',
  ];
  const headerRow = ws.getRow(5);
  headerRow.values = headers;
  headerRow.height = 25;
  headers.forEach((_, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: CLR.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CLR.black } };
    cell.border = thinBorder(CLR.dark);
    cell.alignment = { vertical: 'middle', horizontal: idx === 8 ? 'right' : 'center' };
  });

  rows.forEach((row, idx) => {
    const r = 6 + idx;
    const xlRow = ws.getRow(r);
    const statusLabel =
      row.approvalStatus === 'approved'
        ? 'SUDAH ACC'
        : row.approvalStatus === 'rejected'
          ? 'DITOLAK'
          : 'MENUNGGU ACC';
    xlRow.values = [
      idx + 1,
      row.memberName,
      row.memberEmail,
      row.accountName,
      row.accountNumber || 'Belum diisi',
      row.broker || 'Belum diisi',
      row.tradingStyle,
      row.currency,
      row.startingBalance,
      statusLabel,
      row.notes || '-',
      row.approvalNote || '-',
    ];
    xlRow.height = 20;
    const bg = idx % 2 === 1 ? CLR.zebra : CLR.white;

    for (let col = 1; col <= 12; col++) {
      const cell = xlRow.getCell(col);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.border = thinBorder();
      cell.font = { name: 'Calibri', size: 10, color: { argb: CLR.text } };
      cell.alignment = {
        vertical: 'middle',
        horizontal: col === 1 || col === 7 || col === 8 || col === 10 ? 'center' : col === 9 ? 'right' : 'left',
        wrapText: col === 11 || col === 12,
      };
    }

    if (!row.accountNumber) {
      xlRow.getCell(5).font = { name: 'Calibri', size: 10, italic: true, color: { argb: CLR.amberText } };
    } else {
      xlRow.getCell(5).font = { name: 'Calibri', size: 10, bold: true, color: { argb: CLR.text } };
    }
    if (!row.broker) {
      xlRow.getCell(6).font = { name: 'Calibri', size: 10, italic: true, color: { argb: CLR.amberText } };
    } else {
      xlRow.getCell(6).font = { name: 'Calibri', size: 10, bold: true, color: { argb: CLR.orange } };
    }
    xlRow.getCell(9).numFmt = getMoneyFormat(row.currency);

    const statusCell = xlRow.getCell(10);
    statusCell.font = {
      name: 'Calibri',
      size: 9.5,
      bold: true,
      color: {
        argb:
          row.approvalStatus === 'approved'
            ? CLR.greenText
            : row.approvalStatus === 'rejected'
              ? CLR.redText
              : CLR.orange,
      },
    };
    statusCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: {
        argb:
          row.approvalStatus === 'approved'
            ? CLR.greenBg
            : row.approvalStatus === 'rejected'
              ? CLR.redBg
              : CLR.orangeSoft,
      },
    };
  });

  ws.autoFilter = {
    from: { row: 5, column: 1 },
    to: { row: Math.max(5, 5 + rows.length), column: 12 },
  };

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `NMC-FX-Admin-ID-Broker-${today}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
