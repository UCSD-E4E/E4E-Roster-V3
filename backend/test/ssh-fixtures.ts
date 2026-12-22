// Synthetic OpenSSH wire records for storage tests. No private keys.
function publicKey(type: string, size: number) {
  const blob = Buffer.alloc(8 + type.length + size, 0xab);
  blob.writeUInt32BE(type.length);
  blob.write(type, 4);
  blob.writeUInt32BE(size, 4 + type.length);
  return type + ' ' + blob.toString('base64');
}

export const edKey = publicKey('ssh-ed25519', 32);
export const hybridKey = publicKey('ssh-mldsa44-ed25519', 1344);
