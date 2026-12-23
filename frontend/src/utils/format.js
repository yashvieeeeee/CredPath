export function formatINR(value, { decimals = 0 } = {}) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(value));
}

export function formatPct(value, { decimals = 1 } = {}) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return 'N/A';
  }
  return `${Number(value).toFixed(decimals)}%`;
}

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatStatusLabel(status) {
  const map = {
    pending: 'Pending',
    in_progress: 'In Progress',
    completed: 'Completed',
  };
  return map[status] || status;
}

export function formatPriorityLabel(priority) {
  if (!priority) return '—';
  return priority.charAt(0).toUpperCase() + priority.slice(1).toLowerCase();
}

export function formatAccountAge(months) {
  if (months === null || months === undefined) return 'Not provided';
  const num = Number(months);
  if (num < 12) return `${num} ${num === 1 ? 'month' : 'months'}`;
  const years = Math.floor(num / 12);
  const rem = num % 12;
  if (rem === 0) return `${years} ${years === 1 ? 'year' : 'years'}`;
  return `${years}y ${rem}m`;
}

