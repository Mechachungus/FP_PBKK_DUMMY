export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

export function formatIdr(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

export function getImageUrl(filename: string): string {
  return `${API_URL}/upload/${encodeURIComponent(filename)}`;
}
