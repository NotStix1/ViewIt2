import { prisma } from '../../shared/prisma.js';
import { encryptToBase64, decryptFromBase64 } from '../../shared/security/crypto.js';

// Types representing plain credentials
export type IPTVPlainCredentials = {
  serverUrl: string;
  username: string;
  password: string;
  userId: string;
};

// Create IPTVAccount with encryption
export async function createIPTVAccount(input: IPTVPlainCredentials) {
  const passwordEnc = encryptToBase64(input.password);
  const account = await prisma.iPTVAccount.create({
    data: {
      serverUrl: input.serverUrl,
      username: input.username,
      passwordEnc,
      userId: input.userId,
    },
  });
  return account;
}

// Update IPTVAccount password (and optionally username/serverUrl)
export async function updateIPTVAccountEncrypted(id: string, data: Partial<Omit<IPTVPlainCredentials, 'userId'>>) {
  const toUpdate: Record<string, unknown> = {};
  if (typeof data.serverUrl === 'string') toUpdate.serverUrl = data.serverUrl;
  if (typeof data.username === 'string') toUpdate.username = data.username;
  if (typeof data.password === 'string') toUpdate.passwordEnc = encryptToBase64(data.password);

  const updated = await prisma.iPTVAccount.update({
    where: { id },
    data: toUpdate,
  });
  return updated;
}

// Helper to decrypt a stored passwordEnc to plain text (use sparingly)
export function decryptIPTVPassword(passwordEnc: string): string {
  return decryptFromBase64(passwordEnc);
}