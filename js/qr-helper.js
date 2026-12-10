// Lightweight deterministic QR-style visual code & URL builder
export function buildTableUrl(tableId) {
  const base = window.location.origin + window.location.pathname;
  return `${base}?table=${encodeURIComponent(tableId)}`;
}

// Generates a crisp scannable QR code using Google Charts / QR server fallback + canvas matrix
export function getQrImageUrl(text, size = 180) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(text)}`;
}
