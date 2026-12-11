import { Email } from '@kotelo/domain';

export const inviteRoles = ['member', 'viewer', 'admin'] as const;

export type InviteRole = (typeof inviteRoles)[number];

export interface InviteDraft {
  readonly email: string;
  readonly name: string;
  readonly role: InviteRole;
}

export type InviteProblem = 'email' | 'name' | 'role';

export type InviteResult =
  | { readonly ok: true; readonly invite: InviteDraft }
  | { readonly ok: false; readonly errors: Partial<Record<InviteProblem, true>> };

const text = (form: FormData, name: string): string => {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
};

export const isInviteRole = (value: string): value is InviteRole =>
  inviteRoles.some((role) => role === value);

export const readInviteForm = (form: FormData): InviteResult => {
  const email = Email.create(text(form, 'email'));
  const name = text(form, 'name');
  const role = text(form, 'role');
  if (!email.ok || name === '' || name.length > 100 || !isInviteRole(role)) {
    return {
      ok: false,
      errors: {
        ...(email.ok ? {} : { email: true as const }),
        ...(name === '' || name.length > 100 ? { name: true as const } : {}),
        ...(isInviteRole(role) ? {} : { role: true as const }),
      },
    };
  }
  return { ok: true, invite: { email: email.value.value, name, role } };
};

export const invitePath = (token: string): string => `/invite/${encodeURIComponent(token)}`;

export const readToken = (value: unknown): string | null =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{16,128}$/.test(value) ? value : null;
