import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addSshKey, setLdapTestOverrides, setSshKeys } from '../src/services/ldap';
import { validSshKey } from '../src/services/ssh-keys';
import { parseSshKeys } from '../src/ui/ssh-keys.server';
import { edKey, hybridKey } from './ssh-fixtures';

test('mixed SSH keys retain comments and full hybrid payloads through form parsing and LDAP', async t => {
  const keys = [edKey + ' old laptop', hybridKey + ' new laptop'];
  const profile = { sshKeys: keys.join('\r\n\r\n') };
  assert.deepEqual(parseSshKeys(profile.sshKeys), keys);
  assert.deepEqual(parseSshKeys('  '), []);
  const writes: string[][] = [];
  setLdapTestOverrides({
    addSshKey: async (_, key) => { writes.push([key]); return { status: 'success', message: '' }; },
    setSshKeys: async (_, list) => { writes.push(list); return { status: 'success', message: '' }; },
  });
  t.after(() => setLdapTestOverrides(undefined));
  await addSshKey('member', keys[1]);
  await setSshKeys('member', keys);
  assert.equal((await setSshKeys('member', [...keys, 'ssh-rsa AAAA'])).status, 'failed');
  assert.deepEqual(writes, [[keys[1]], keys]);
});

test('unsupported, truncated, mislabeled and multiline keys fail validation', () => {
  for (const key of ['ssh-rsa AAAA', '-----BEGIN OPENSSH PRIVATE KEY-----', hybridKey.slice(0, -12),
    edKey.replace('ssh-ed25519', 'ssh-mldsa44-ed25519'), hybridKey.replace('ssh-mldsa44-ed25519', 'ssh-ed25519'),
    hybridKey + '\nssh-rsa AAAA']) {
    assert.equal(validSshKey(key), false);
    assert.throws(() => parseSshKeys(key));
  }
});
