export const sshKeyError = 'Enter one ssh-ed25519 or ssh-mldsa44-ed25519 public key per line.';

// Both OpenSSH formats encode two length-prefixed strings. The hybrid
// public key contains the 1312-byte ML-DSA-44 key followed by 32 Ed25519 bytes.
export function validSshKey(line: string): boolean {
  const match = /^(ssh-ed25519|ssh-mldsa44-ed25519)[ \t]+([A-Za-z0-9+/]+={0,2})(?:[ \t]+[^\r\n\0]*)?$/.exec(line);
  if (!match) return false;
  const [, type, encoded] = match;
  const size = type === 'ssh-ed25519' ? 32 : 1312 + 32;
  const blob = Buffer.from(encoded, 'base64');
  const canonical = blob.toString('base64');
  return blob.length === 8 + type.length + size
    && (encoded === canonical || encoded === canonical.replace(/=+$/, ''))
    && blob.readUInt32BE(0) === type.length
    && blob.subarray(4, 4 + type.length).equals(Buffer.from(type))
    && blob.readUInt32BE(4 + type.length) === size;
}
