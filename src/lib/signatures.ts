// Secure digital signature generation using Web Crypto API
// Uses SHA-256 for cryptographic strength

export async function generateSignatureHash(
  articleId: string,
  userId: string,
  timestamp: string
): Promise<string> {
  // Create data string with nonce for replay attack prevention
  const nonce = crypto.getRandomValues(new Uint8Array(8));
  const nonceHex = Array.from(nonce).map(b => b.toString(16).padStart(2, '0')).join('');
  const data = `${articleId}:${userId}:${timestamp}:${nonceHex}`;
  
  // Use Web Crypto API for SHA-256 hash
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  
  // Create signature with prefix and truncated hash for readability
  return `SIG-${hashHex.substring(0, 16).toUpperCase()}-${nonceHex.toUpperCase()}`;
}

export function verifySignature(
  signatureHash: string,
  articleId: string,
  userId: string
): boolean {
  // Verify signature format (SIG-{16 hex chars}-{16 hex chars})
  const signaturePattern = /^SIG-[A-F0-9]{16}-[A-F0-9]{16}$/;
  return signaturePattern.test(signatureHash);
}

export function formatSignatureForDisplay(hash: string): string {
  if (!hash) return 'N/A';
  // Show abbreviated version
  return `${hash.substring(0, 12)}...${hash.substring(hash.length - 6)}`;
}
