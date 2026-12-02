'use strict';

// Repassa, pelo próprio domínio, a foto externa de uma notícia para o cartão
// de compartilhamento (public/js/share.js). As fotos de arquivo ficam em sites
// de terceiros que não enviam cabeçalhos CORS; sem este repasse a imagem
// "contamina" o <canvas> e o PNG não pode ser exportado.
//
// Proteções: só https, só hosts públicos (DNS verificado a cada salto de
// redirecionamento), só image/* (sem SVG), no máximo 8 MB e 8 s, e a resposta
// sai com CSP sandbox + nosniff para nunca ser interpretada como página.
const dns = require('node:dns').promises;
const net = require('node:net');
const readResponseLimited = require('../../read-response-limited');

const MAX_BYTES = 8 * 1024 * 1024;
const TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 3;
const ALLOWED_TYPES = /^image\/(?:jpeg|png|webp|gif|avif)$/i;

function isPrivateAddress(address) {
  if (net.isIPv4(address)) {
    const [a, b] = address.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224
      || (a === 100 && b >= 64 && b <= 127)
      || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168)
      || (a === 198 && (b === 18 || b === 19));
  }
  if (net.isIPv6(address)) {
    const value = address.toLowerCase();
    if (value === '::' || value === '::1') return true;
    const mapped = value.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateAddress(mapped[1]);
    return /^(?:fc|fd|fe[89ab]|ff)/.test(value);
  }
  return true;
}

function parseTarget(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  if (url.port && url.port !== '443') return null;
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal')) return null;
  if (net.isIP(host) && isPrivateAddress(host)) return null;
  return url;
}

async function resolvesPublicly(hostname, lookup) {
  const host = hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host)) return !isPrivateAddress(host);
  try {
    const addresses = await lookup(host, { all: true, verbatim: true });
    return addresses.length > 0 && addresses.every(entry => !isPrivateAddress(entry.address));
  } catch {
    return false;
  }
}

function createShareImageProxy({ fetchImpl = globalThis.fetch, lookup = dns.lookup } = {}) {
  return async function shareImage(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      return res.status(405).end();
    }
    // Só o próprio site usa a rota: navegadores informam a origem do pedido.
    const site = req.headers?.['sec-fetch-site'];
    if (site && site !== 'same-origin') return res.status(403).end();

    let target = parseTarget(req.query?.url);
    if (!target) return res.status(400).end();

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      let upstream = null;
      for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
        if (!(await resolvesPublicly(target.hostname, lookup))) return res.status(400).end();
        upstream = await fetchImpl(target.href, {
          redirect: 'manual',
          signal: controller.signal,
          headers: { Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8', 'User-Agent': 'KingsNewsletter-ShareCard/1.0' }
        });
        if (![301, 302, 303, 307, 308].includes(upstream.status)) break;
        const location = upstream.headers.get('location');
        target = location ? parseTarget(new URL(location, target).href) : null;
        if (!target) return res.status(502).end();
        upstream = null;
      }
      if (!upstream || !upstream.ok) return res.status(502).end();
      const type = String(upstream.headers.get('content-type') || '').split(';')[0].trim();
      if (!ALLOWED_TYPES.test(type)) return res.status(415).end();
      const body = await readResponseLimited(upstream, MAX_BYTES, 'Imagem grande demais.');
      res.setHeader('Content-Type', type);
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
      return res.status(200).send(body);
    } catch {
      return res.status(502).end();
    } finally {
      clearTimeout(timer);
    }
  };
}

const handler = createShareImageProxy();
module.exports = handler;
module.exports.createShareImageProxy = createShareImageProxy;
module.exports.isPrivateAddress = isPrivateAddress;
module.exports.parseTarget = parseTarget;
