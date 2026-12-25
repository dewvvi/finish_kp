export function formatRupiah(amount: number): string {
  const formatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return `Rp${formatted}`;
}

export function formatLiveWibDateTime(date = new Date()): string {
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  // Convert to WIB (UTC+7)
  const utcMs = date.getTime() + date.getTimezoneOffset() * 60000;
  const wibDate = new Date(utcMs + 7 * 3600000);

  const dayName = days[wibDate.getDay()];
  const dayNum = String(wibDate.getDate()).padStart(2, '0');
  const monthName = months[wibDate.getMonth()];
  const year = wibDate.getFullYear();
  const hours = String(wibDate.getHours()).padStart(2, '0');
  const minutes = String(wibDate.getMinutes()).padStart(2, '0');

  return `${dayName}, ${dayNum} ${monthName} ${year} • ${hours}:${minutes} WIB`;
}

export function formatOrderDateTimeWib(
  iso?: string,
  fallbackLabel?: string
): string {
  if (iso) {
    const parsed = new Date(iso);
    if (!Number.isNaN(parsed.getTime())) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      const utcMs = parsed.getTime() + parsed.getTimezoneOffset() * 60000;
      const wibDate = new Date(utcMs + 7 * 3600000);
      const dayNum = String(wibDate.getDate()).padStart(2, '0');
      const monthName = months[wibDate.getMonth()];
      const year = wibDate.getFullYear();
      const hours = String(wibDate.getHours()).padStart(2, '0');
      const minutes = String(wibDate.getMinutes()).padStart(2, '0');
      return `${dayNum} ${monthName} ${year} • ${hours}:${minutes} WIB`;
    }
  }
  return fallbackLabel || '-';
}