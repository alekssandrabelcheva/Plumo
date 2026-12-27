const http = require('http');
const users = { 'tok-premium': 'u-premium', 'tok-free': 'u-free' };
const deleted = [];
http.createServer((req, res) => {
  let b = ''; req.on('data', c => b += c); req.on('end', () => {
    const j = (s, o) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.url === '/auth/v1/user') {
      const t = (req.headers.authorization || '').replace('Bearer ', '');
      return users[t] && req.headers.apikey === 'service-secret' ? j(200, { id: users[t], email: 'x@y.z' }) : j(401, { msg: 'bad jwt' });
    }
    if (req.url.startsWith('/auth/v1/admin/users/') && req.method === 'DELETE') {
      if (req.headers.authorization !== 'Bearer service-secret') return j(401, {});
      deleted.push(req.url.split('/').pop()); return j(200, {});
    }
    if (req.url === '/deleted') return j(200, deleted);
    if (req.url.startsWith('/v1/subscribers/')) {
      const id = decodeURIComponent(req.url.split('/').pop());
      const ent = id === 'u-premium' ? { premium: { expires_date: new Date(Date.now() + 86400e3).toISOString(), product_identifier: 'plumo_premium_yearly' } } : {};
      return req.headers.authorization === 'Bearer rc-secret' ? j(200, { subscriber: { entitlements: ent } }) : j(401, {});
    }
    if (req.url === '/v1/messages') { const m = JSON.parse(b); return j(200, { content: [{ type: 'text', text: 'hi from ' + m.model }] }); }
    j(404, {});
  });
}).listen(8799);
