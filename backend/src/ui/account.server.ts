import { parseSshKeys } from './ssh-keys.server';
import { getPersonStatuses, type PersonStatus } from './person-status.server';
import { db } from '../services/db';
import * as ldap from '../services/ldap';
import { data } from 'react-router';
import type { RosterUiContext } from './projects.server';

export interface AccountProfile {
  status: PersonStatus;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  secondaryEmail: string | null;
  phone: string | null;
  role: string | null;
  expiryDate: string | null;
  disabled: boolean;
  githubUsername: string | null;
  slackUsername: string | null;
  slackConnected: boolean;
  ldapGroups: string[];
  sshPublicKeys: string[];
}

export async function getAccountProfile(context: RosterUiContext): Promise<AccountProfile | null> {
  const [{ rows }, ldapUser] = await Promise.all([
    db.query<{
      first_name: string | null; last_name: string | null; email: string | null;
      secondary_email: string | null; phone: string | null; role: string | null;
      expiry_date: string | null; disabled: boolean; github_username: string | null;
      slack_username: string | null; slack_identity: string | null; ldap_groups: string[];
    }>(`SELECT first_name, last_name, email, secondary_email, phone, role,
               TO_CHAR(expiry_date, 'YYYY-MM-DD') AS expiry_date,
               disabled, github_username, slack_username, ldap_groups,
               (SELECT external_id FROM integration_identities x WHERE x.username=users.username
                 AND x.org_id=$2 AND x.service='slack') AS slack_identity
        FROM users WHERE username = $1`, [context.user.username, context.org.id]),
    context.user.isLocalAdmin ? Promise.resolve(null) : ldap.getUser(context.user.username).catch(() => null),
  ]);
  const profile = rows[0];
  if (!profile) return null;
  const statuses = await getPersonStatuses(context.user.isLocalAdmin ? undefined : context.org.id, context.user.username);
  return {
    status: statuses.get(context.user.username)!,
    firstName: profile.first_name, lastName: profile.last_name, email: profile.email,
    secondaryEmail: profile.secondary_email, phone: profile.phone, role: profile.role,
    expiryDate: profile.expiry_date, disabled: profile.disabled,
    githubUsername: profile.github_username, slackUsername: profile.slack_username ?? profile.slack_identity, slackConnected: Boolean(profile.slack_identity),
    ldapGroups: profile.ldap_groups ?? [], sshPublicKeys: ldapUser?.sshPublicKeys ?? [],
  };
}

export async function updateAccountProfile(
  context: RosterUiContext,
  fields: { secondaryEmail: string; phone: string; sshKeys: string },
): Promise<void> {
  const sshPublicKeys = context.user.isLocalAdmin ? [] : parseSshKeys(fields.sshKeys);
  if (!context.user.isLocalAdmin) {
    const result = await ldap.setSshKeys(context.user.username, sshPublicKeys);
    if (result.status === 'failed') throw data(result.message, { status: 400 });
  }
  await db.query(
    'UPDATE users SET secondary_email = $1, phone = $2, updated_at = NOW() WHERE username = $3',
    [fields.secondaryEmail.trim().toLowerCase() || null, fields.phone.trim() || null, context.user.username],
  );
}
