export type BiometricResult = 'verified' | 'cancelled' | 'unavailable';

const CRED_ID_STORAGE_KEY = 'sks_biometric_cred_id';

function bufferToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str: string): ArrayBuffer {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer as ArrayBuffer;
}

function randomBytes(length: number): ArrayBuffer {
  const bytes = new Uint8Array(length);
  window.crypto.getRandomValues(bytes);
  return bytes.buffer as ArrayBuffer;
}

export function clearStoredBiometricCredential(): void {
  try {
    window.localStorage.removeItem(CRED_ID_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function isFingerprintAuthAvailable(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.isSecureContext) {
    return false;
  }
  if (
    typeof window.PublicKeyCredential === 'undefined' ||
    typeof navigator.credentials?.create !== 'function' ||
    typeof window.crypto?.getRandomValues !== 'function'
  ) {
    return false;
  }
  try {
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/**
 * Classifies WebAuthn DOMException names so user cancellation never silently
 * falls back to the password-less path, while unsupported/blocked environments
 * cleanly fall back to the 2-step confirmation flow.
 */
export function classifyBiometricError(err: unknown): 'cancelled' | 'unavailable' {
  const name =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name: unknown }).name)
      : '';
  if (name === 'NotAllowedError' || name === 'AbortError') {
    return 'cancelled';
  }
  return 'unavailable';
}

/**
 * Prompts the device's native fingerprint / biometric / screen-lock authenticator.
 * Returns:
 * - 'verified' if the user passed biometric verification
 * - 'cancelled' if the user dismissed the prompt
 * - 'unavailable' if this device, browser, or iframe does not support it
 */
export async function verifyWithFingerprint(
  reasonLabel = 'Erase all Shree Keshri Synthetics data'
): Promise<BiometricResult> {
  const available = await isFingerprintAuthAvailable();
  if (!available) return 'unavailable';

  // Try asserting an existing registered platform credential first
  let savedCredId: string | null = null;
  try {
    savedCredId = window.localStorage.getItem(CRED_ID_STORAGE_KEY);
  } catch {
    savedCredId = null;
  }

  if (savedCredId && typeof navigator.credentials?.get === 'function') {
    try {
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge: randomBytes(32),
          allowCredentials: [
            {
              type: 'public-key',
              id: base64UrlToBytes(savedCredId),
              transports: ['internal'],
            },
          ],
          userVerification: 'required',
          timeout: 60000,
        },
      });
      if (assertion) return 'verified';
    } catch (err) {
      const kind = classifyBiometricError(err);
      if (kind === 'cancelled') return 'cancelled';
      // Otherwise clear stale credential and try creating a fresh one below
      clearStoredBiometricCredential();
    }
  }

  // Register/verify via native platform authenticator (Android fingerprint / biometric prompt)
  try {
    const created = (await navigator.credentials.create({
      publicKey: {
        challenge: randomBytes(32),
        rp: {
          name: 'Shree Keshri Synthetics',
        },
        user: {
          id: randomBytes(16),
          name: 'owner@shreekeshrisynthetics.local',
          displayName: reasonLabel,
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 }, // ES256
          { type: 'public-key', alg: -257 }, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        attestation: 'none',
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (created?.rawId) {
      try {
        window.localStorage.setItem(
          CRED_ID_STORAGE_KEY,
          bufferToBase64Url(created.rawId)
        );
      } catch {
        // Verification still succeeded even if caching credential ID fails
      }
      return 'verified';
    }
    return 'unavailable';
  } catch (err) {
    return classifyBiometricError(err);
  }
}
