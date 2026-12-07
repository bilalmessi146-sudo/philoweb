/**
 * Owner panel fallback passcode.
 *
 * Only the PBKDF2-SHA256 hash is stored here — never the plaintext. The
 * plaintext passcode is handed to the site owner once, out of band, and can
 * be changed later from /admin (the new hash is stored in Turso).
 *
 * If `ADMIN_KEY` is configured in Cloudflare (Variables and secrets), it takes
 * precedence over this fallback.
 */
export const OWNER_FALLBACK_HASH =
  'pbkdf2$sha256$100000$qJ93FcAxyuiHyirA/waZPQ==$fYnMazlBMPCMTTU5lq8ak7aPcBRgdQ8ZXls673LQmuM=';

/** Burned into every owner session token; a normal user token can never match. */
export const OWNER_SUBJECT = 'philo-owner-panel';
