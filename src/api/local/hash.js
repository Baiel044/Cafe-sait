// Демо үчүн SHA-256 + туз. Чыныгы серверде bcrypt колдонулат.
export async function hashPassword(password, salt = randomSalt()) {
  const data = new TextEncoder().encode(salt + ':' + password);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `sha256$${salt}$${hex}`;
}

export async function verifyPassword(password, stored) {
  const [, salt] = String(stored).split('$');
  return (await hashPassword(password, salt)) === stored;
}

export function randomSalt() {
  return [...globalThis.crypto.getRandomValues(new Uint8Array(8))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function randomToken(bytes = 12) {
  return [...globalThis.crypto.getRandomValues(new Uint8Array(bytes))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
