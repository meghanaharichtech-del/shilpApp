const tones = {
  green: { backgroundColor: '#DCFCE7', color: '#166534' },
  orange: { backgroundColor: '#FFF1E6', color: '#9A3412' },
  purple: { backgroundColor: '#F3E8FF', color: '#6B21A8' },
  blue: { backgroundColor: '#DBEAFE', color: '#1E40AF' },
  amber: { backgroundColor: '#FEF3C7', color: '#92400E' },
  neutral: { backgroundColor: '#F3F4F6', color: '#374151' },
};
const normalize = value => String(value || '').trim().toLowerCase().replace(/[\s_-]+/g, '');

export function categoryChipColors(value) {
  const key = normalize(value);
  if (['residential', 'residency', 'residence'].includes(key)) return tones.green;
  if (key === 'commercial') return tones.orange;
  if (['plot', 'plots', 'plotting', 'land'].includes(key)) return tones.purple;
  return tones.neutral;
}

export function statusChipColors(value) {
  const key = normalize(value);
  if (key === 'comingsoon') return tones.blue;
  if (key === 'underconstruction') return tones.amber;
  if (['readypossession', 'readytomove'].includes(key)) return tones.green;
  return tones.neutral;
}

export function propertyStatusLabel(value) {
  return String(value || 'Available').replace(/[-_]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
}
