import { data } from 'react-router';
import { sshKeyError, validSshKey } from '../services/ssh-keys';

// Validate the entire submission before any profile or directory writes.
export function parseSshKeys(value: string): string[] {
  const keys = value.split('\n').map(key => key.trim()).filter(Boolean);
  if (!keys.every(validSshKey)) throw data(sshKeyError, { status: 400 });
  return keys;
}
