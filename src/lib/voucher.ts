/**
 * The token inside a voucher QR, or null. Only the token is taken from what was
 * scanned: an address from a QR is never followed.
 */
export function voucherToken(scanned: string) {
  return /\/handover\/([A-Za-z0-9_-]{20,64})\/?$/.exec(scanned.trim())?.[1] ?? null;
}
