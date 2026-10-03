/**
 * A plain 404 for the paths scanners try.
 *
 * franker is a single-page app, so `_redirects` answers every unknown path with
 * index.html and a 200. Harmless — there is no /.env or /wp-login.php to leak —
 * but to a scanner a 200 on /.git/config reads as a hit, and it comes back for
 * more: in the logs from late september, more than half of all requests were
 * bots walking a list like this one.
 *
 * Only the paths in public/_routes.json reach a Function at all; everything
 * else (the app's own routes, /@handle profiles included) is served as static
 * files without one, so this never sits in front of a real page.
 */

const JUNK =
  /^\/(?:\.(?!well-known\/)|wp-|wordpress\/|xmlrpc\.php|@vite\/|actuator\/|telescope\/|server-status|cgi-bin\/|phpmyadmin)|\.(?:php\d?|aspx?|jsp|cgi|env|ini|sql|bak|old|zip|tar|gz|7z|rar|ya?ml|map)$/i;

const API = new Set(['/api/unfurl']);

export async function onRequest(context: { request: Request; next: () => Promise<Response> }) {
  const path = new URL(context.request.url).pathname.replace(/^\/{2,}/, '/');
  const unknownApi = path.startsWith('/api/') || path === '/api' ? !API.has(path) : false;
  if (unknownApi || JUNK.test(path)) {
    return new Response('not found\n', {
      status: 404,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'public, max-age=86400',
        'x-content-type-options': 'nosniff',
      },
    });
  }
  return context.next();
}
