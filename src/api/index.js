// Маалымат алган катмар. Vue компоненттери ушул `api` жана `realtime` объекттерин гана колдонот.
//   VITE_API_MODE=local (демейки) — 0-этап, GitHub Pages демосу, сервер жок
//   VITE_API_MODE=http           — 1-этап, Express + PostgreSQL сервери (/api/v1 + Socket.IO)
// Режим билд учурунда тандалат; колдонулбаган ишке ашыруу бандлга кирбейт.
const impl = import.meta.env.VITE_API_MODE === 'http' ? await import('./http.js') : await import('./local.js');

export const api = impl.api;
export const realtime = impl.realtime;
export const setToken = impl.setToken;
export const setOnUnauthorized = impl.setOnUnauthorized;
