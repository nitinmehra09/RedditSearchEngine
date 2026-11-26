// Formatting helpers shared by components.

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_HOUR = MS_PER_MINUTE * 60;
const MS_PER_DAY = MS_PER_HOUR * 24;
const MS_PER_MONTH = MS_PER_DAY * 30;
const MS_PER_YEAR = MS_PER_DAY * 365;

function plural(value, unit) {
  return value === 1 ? `1 ${unit} ago` : `${value} ${unit}s ago`;
}

export function getRelativeTime(timestamp, now = Date.now()) {
  if (!timestamp) return '';
  const past = new Date(timestamp).getTime();
  if (Number.isNaN(past)) return '';
  const elapsed = now - past;

  if (elapsed < MS_PER_MINUTE) return 'just now';
  if (elapsed < MS_PER_HOUR) return plural(Math.round(elapsed / MS_PER_MINUTE), 'minute');
  if (elapsed < MS_PER_DAY) return plural(Math.round(elapsed / MS_PER_HOUR), 'hour');
  if (elapsed < MS_PER_MONTH) return plural(Math.round(elapsed / MS_PER_DAY), 'day');
  if (elapsed < MS_PER_YEAR) return plural(Math.round(elapsed / MS_PER_MONTH), 'month');
  return plural(Math.round(elapsed / MS_PER_YEAR), 'year');
}

export function formatCount(value) {
  return (typeof value === 'number' && Number.isFinite(value) ? value : 0).toLocaleString();
}

export function redditUrl(permalink) {
  if (!permalink) return 'https://www.reddit.com';
  if (/^https?:\/\//i.test(permalink)) return permalink;
  return `https://www.reddit.com${permalink.startsWith('/') ? '' : '/'}${permalink}`;
}
