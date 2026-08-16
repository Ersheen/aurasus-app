import { createHash } from 'crypto';

const SALT = process.env.AURASUS_ANON_SALT || 'default_aurasus_salt_123';

export function getAuthorHash(userId: string): string {
  return createHash('sha256').update(userId + SALT).digest('hex');
}
