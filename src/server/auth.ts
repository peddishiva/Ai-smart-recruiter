import { randomBytes, randomUUID, createHash, scrypt, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { z } from 'zod';
import type { User } from '@/types';
import { database, transaction } from './database';
import { Problem } from './http';

const cookie = 'recruiter_session';
const lifetime = 60 * 60 * 24 * 7;
const digest = (value: string) => createHash('sha256').update(value).digest('hex');

function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (err, hash) =>
      err ? reject(err) : resolve(hash),
    );
  });
}

async function encode(password: string) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + (await derive(password, salt)).toString('hex');
}

async function matches(password: string, stored?: string) {
  const [salt, value] = stored?.split(':') ?? ['empty', '00'.repeat(64)];
  const result = await derive(password, salt);
  return timingSafeEqual(result, Buffer.from(value, 'hex')) && !!stored;
}

export async function currentUser(): Promise<User | undefined> {
  const token = (await cookies()).get(cookie)?.value;
  if (!token) return;
  const row = database()
    .prepare(
      `SELECT users.id,email,name FROM users JOIN sessions ON users.id=sessions.userId
    WHERE digest=? AND expires>?`,
    )
    .get(digest(token), Date.now()) as User | undefined;
  // SQLite returns a null-prototype row. React requires a plain object across the server boundary.
  return row && { ...row };
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new Problem(401, 'Please sign in.');
  return user;
}

async function issue(userId: string) {
  const token = randomBytes(32).toString('base64url');
  const db = database();
  db.prepare('DELETE FROM sessions WHERE expires <= ?').run(Date.now());
  db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(
    digest(token),
    userId,
    Date.now() + lifetime * 1000,
  );
  (await cookies()).set(cookie, token, {
    path: '/',
    maxAge: lifetime,
    sameSite: 'lax',
    httpOnly: true,
    secure: process.env.RECRUITER_ORIGIN?.startsWith('https://') || false,
  });
}

function rateLimit(key: string, limit: number) {
  const db = database();
  db.prepare('DELETE FROM attempts WHERE expires <= ?').run(Date.now());
  const row = db
    .prepare(
      `INSERT INTO attempts VALUES (?,1,?) ON CONFLICT(id) DO UPDATE
    SET count=count+1 RETURNING count`,
    )
    .get(key, Date.now() + 600000);
  if (Number(row?.count) > limit)
    throw new Problem(429, 'Too many attempts. Please try again in 10 minutes.');
}

const password = z.string().min(10, 'Use at least 10 characters for your password.').max(256);
const credentials = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(80).optional(),
  email: z.string().trim().toLowerCase().max(254).email('Enter a valid email address.'),
  password,
});

export async function authenticate(action: string, input: unknown) {
  const db = database();
  if (action === 'logout') {
    const jar = await cookies();
    db.prepare('DELETE FROM sessions WHERE digest=?').run(digest(jar.get(cookie)?.value || ''));
    jar.delete(cookie);
    return;
  }
  if (action === 'password') {
    const user = await requireUser();
    const fields = z.object({ currentPassword: password, password }).parse(input);
    rateLimit(user.email, 10);
    const row = db.prepare('SELECT password FROM users WHERE id=?').get(user.id);
    if (!(await matches(fields.currentPassword, String(row?.password))))
      throw new Problem(400, 'Current password is incorrect.');
    const next = await encode(fields.password);
    transaction(db, () => {
      db.prepare('UPDATE users SET password=? WHERE id=?').run(next, user.id);
      db.prepare('DELETE FROM sessions WHERE userId=?').run(user.id);
      db.prepare('DELETE FROM attempts WHERE id=?').run(user.email);
    });
    return issue(user.id);
  }
  if (!['login', 'register'].includes(action)) throw new Problem(404, 'Unknown account action.');
  const { email, name, password: secret } = credentials.parse(input);
  rateLimit('total', 80);
  rateLimit(email, 10);
  if (action === 'register') {
    if (process.env.RECRUITER_REGISTRATION === 'closed')
      throw new Problem(403, 'Account creation is disabled.');
    if (!name) throw new Problem(400, 'Enter your name.');
    const id = randomUUID();
    const saved = db
      .prepare('INSERT OR IGNORE INTO users VALUES (?,?,?,?)')
      .run(id, email, name, await encode(secret));
    if (!saved.changes)
      throw new Problem(409, 'An account already exists for this email. Please sign in.');
    return issue(id);
  }
  const account = db.prepare('SELECT id,password FROM users WHERE email=?').get(email);
  if (!(await matches(secret, account?.password as string | undefined)) || !account) {
    throw new Problem(401, 'Incorrect email or password.');
  }
  db.prepare('DELETE FROM attempts WHERE id=?').run(email);
  await issue(String(account.id));
}
