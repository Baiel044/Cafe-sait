import QRCode from 'qrcode';

export const qrDataUrl = (text, size = 240) =>
  QRCode.toDataURL(text, { width: size, margin: 1, errorCorrectionLevel: 'M' });

// Стол үчүн шилтеме: сайттын ушул дареги + ?table=<token>
export function tableUrl(token) {
  const base = window.location.href.split('#')[0];
  return `${base}#/?table=${encodeURIComponent(token)}`;
}
