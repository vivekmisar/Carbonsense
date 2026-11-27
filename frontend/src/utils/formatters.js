/**
 * Formats a number using Indian numbering system (en-IN).
 */
export function formatNumber(val, decimals = 0) {
  if (val === null || val === undefined || isNaN(val)) return '—';
  const num = Number(val);
  return num.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

/**
 * Formats currency in INR with en-IN formatting.
 */
export function formatCurrency(val, decimals = 0) {
  if (val === null || val === undefined || isNaN(val)) return '—';
  const num = Number(val);
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  })}`;
}

/**
 * Converts internal kg CO2e to tonnes (tCO2e = kg / 1000).
 */
export function formatTco2(kgVal, decimals = 2) {
  if (kgVal === null || kgVal === undefined || isNaN(kgVal)) return '—';
  const tonnes = Number(kgVal) / 1000;
  return `${formatNumber(tonnes, decimals)} t`;
}

/**
 * Formats percentage value.
 */
export function formatPercent(val, decimals = 1) {
  if (val === null || val === undefined || isNaN(val)) return '—';
  const num = Number(val);
  const sign = num > 0 ? '+' : '';
  return `${sign}${num.toFixed(decimals)}%`;
}

/**
 * Formats a "YYYY-MM" string into human readable "Mon YYYY" (e.g. "Jan 2021").
 */
export function formatMonth(monthStr) {
  if (!monthStr || typeof monthStr !== 'string') return '—';
  const [year, month] = monthStr.split('-');
  if (!year || !month) return monthStr;
  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  const idx = parseInt(month, 10) - 1;
  return `${monthNames[idx] || month} ${year}`;
}
