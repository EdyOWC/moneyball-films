// Editor sessions. The password lives only in the Netlify variable EDITOR_PASSWORD.
// A correct sign-in gets a signed, 12-hour cookie that page scripts cannot read.
import { createHash, createHmac, scryptSync, timingSafeEqual } from 'node:crypto';

const COOKIE = '__Host-mbf_editor';
const HOURS = 12;
// The password used before v0.60 was readable in the page source. Never accept it again.
const BURNED = new Set(['43d68da9']);
const sha = (s) => createHash('sha256').update(String(s)).digest();
const env = (k) => globalThis.Netlify?.env?.get(k) ?? process.env[k] ?? '';

export function editorConfig() {
  const user = env('EDITOR_USER') || 'AaronSorkin';
  const pass = env('EDITOR_PASSWORD');
  const ready = pass.length >= 12 && !BURNED.has(sha(pass).toString('hex').slice(0, 8));
  return { user, pass, ready };
}

let cachedFor = '', cachedKey = null;
function signingKey(pass) {
  if (cachedFor !== pass) { cachedKey = scryptSync(pass, 'mbf-editor-session-v1', 32); cachedFor = pass; }
  return cachedKey;
}
const sign = (body, pass) => createHmac('sha256', signingKey(pass)).update(body).digest('base64url');
const same = (a, b) => timingSafeEqual(sha(a), sha(b));

export function checkLogin(user, pass) {
  const c = editorConfig();
  // compare both, always, so timing says nothing about which one was wrong
  const u = same(String(user ?? ''), c.user), p = same(String(pass ?? ''), c.pass);
  return c.ready && u && p;
}

export function sessionCookie() {
  const { pass } = editorConfig();
  const body = Buffer.from(JSON.stringify({ exp: Date.now() + HOURS * 3600e3 })).toString('base64url');
  return `${COOKIE}=${body}.${sign(body, pass)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${HOURS * 3600}`;
}
export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export function isEditor(req) {
  const { pass, ready } = editorConfig();
  if (!ready) return false;
  const raw = (req.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith(COOKIE + '='));
  if (!raw) return false;
  const [body, mac] = raw.slice(COOKIE.length + 1).split('.');
  if (!body || !mac || !same(mac, sign(body, pass))) return false;
  try { return JSON.parse(Buffer.from(body, 'base64url').toString()).exp > Date.now(); } catch { return false; }
}

// Writes must come from our own page.
export function sameOrigin(req) {
  const o = req.headers.get('origin');
  return !!o && o === new URL(req.url).origin;
}

export const json = (data, status = 200, headers = {}) =>
  Response.json(data, { status, headers: { 'cache-control': 'no-store', ...headers } });
