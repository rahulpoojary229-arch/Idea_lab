export const TIME_THEMES = [
  {
    id: 'morning',
    label: 'Morning',
    accentName: 'Blue',
    rangeLabel: '5:00 AM – 11:59 AM',
    greeting: 'Good Morning',
    message: 'Fresh pixels and crisp morning light — Mint Cat is wide awake and ready to create.',
    accentColor: '#4DA6FF',
    accentHover: '#6BB7FF',
    accentSoft: 'rgba(77, 166, 255, 0.14)',
    accentBorder: 'rgba(77, 166, 255, 0.34)',
    accentGlow: 'rgba(77, 166, 255, 0.22)',
    accentContrast: '#07131F',
    description: 'Calm sky-blue accents from dawn until noon.',
  },
  {
    id: 'afternoon',
    label: 'Afternoon',
    accentName: 'Yellow',
    rangeLabel: '12:00 PM – 4:59 PM',
    greeting: 'Good Afternoon',
    message: 'Warm golden afternoon energy — a great moment to sketch a pixel note or curate your gallery.',
    accentColor: '#F5C542',
    accentHover: '#FAD468',
    accentSoft: 'rgba(245, 197, 66, 0.14)',
    accentBorder: 'rgba(245, 197, 66, 0.36)',
    accentGlow: 'rgba(245, 197, 66, 0.20)',
    accentContrast: '#1A1403',
    description: 'Bright sunlit-yellow accents through the afternoon hours.',
  },
  {
    id: 'evening',
    label: 'Evening',
    accentName: 'Orange',
    rangeLabel: '5:00 PM – 8:59 PM',
    greeting: 'Good Evening',
    message: 'Amber twilight in the studio — unwind with Mint Cat and capture your evening reflections.',
    accentColor: '#FF8A3D',
    accentHover: '#FFA163',
    accentSoft: 'rgba(255, 138, 61, 0.15)',
    accentBorder: 'rgba(255, 138, 61, 0.36)',
    accentGlow: 'rgba(255, 138, 61, 0.22)',
    accentContrast: '#1D0D02',
    description: 'Warm sunset-orange accents as evening settles in.',
  },
  {
    id: 'night',
    label: 'Night',
    accentName: 'Red',
    rangeLabel: '9:00 PM – 4:59 AM',
    greeting: 'Good Night',
    message: 'Quiet late-night canvas — Mint Cat keeps watch while ruby accents glow softly in the dark.',
    accentColor: '#F25C66',
    accentHover: '#F67A82',
    accentSoft: 'rgba(242, 92, 102, 0.15)',
    accentBorder: 'rgba(242, 92, 102, 0.36)',
    accentGlow: 'rgba(242, 92, 102, 0.22)',
    accentContrast: '#1F0508',
    description: 'Deep ruby-red accents for late-night focus and calm.',
  },
];

/**
 * Determines the active time-based theme from a local Date object:
 * - Morning:   05:00 - 11:59 (Blue)
 * - Afternoon: 12:00 - 16:59 (Yellow)
 * - Evening:   17:00 - 20:59 (Orange)
 * - Night:     21:00 - 04:59 (Red)
 */
export function getThemeForDate(date = new Date()) {
  const hour = date.getHours();

  if (hour >= 5 && hour <= 11) {
    return TIME_THEMES[0];
  }
  if (hour >= 12 && hour <= 16) {
    return TIME_THEMES[1];
  }
  if (hour >= 17 && hour <= 20) {
    return TIME_THEMES[2];
  }
  return TIME_THEMES[3];
}

export function formatLocalTime(date = new Date()) {
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatLocalDate(date = new Date()) {
  return date.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatEntryTimestamp(isoOrDate) {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const dateStr = d.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timeStr = d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${dateStr} · ${timeStr}`;
}
