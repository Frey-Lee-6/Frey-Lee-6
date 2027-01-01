import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

export function fixture() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('./rates.sql', import.meta.url), 'utf8'));
  const query = db.prepare('SELECT day, rate FROM rates WHERE base=? AND quote=? ORDER BY day DESC');
  function handle(request) {
    const { pathname, searchParams } = new URL(request.url);
    const error = (status, message) => Response.json({message}, {status});
    if (request.method !== 'GET') return error(405, 'GET only');
    if (pathname === '/currencies') return Response.json({EUR:'Euro', USD:'Dollar', CNY:'Yuan'});
    const period = pathname.match(/^\/(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/);
    if (!period && pathname !== '/latest') return error(404, 'Unknown endpoint');
    const base = searchParams.get('from'), quote = searchParams.get('to');
    if (!base || !quote || base === quote) return error(400, 'Expected two different currencies');
    if (period && period[1] > period[2]) return error(400, 'Reversed period');
    const rows = query.all(base,quote).filter(r=>!period || (r.day >= period[1] && r.day <= period[2]));
    if (!rows.length) return error(404, 'No fixture data');
    if (!period) return Response.json({base,date:rows[0].day,rates:{[quote]:rows[0].rate}});
    return Response.json({base,rates:Object.fromEntries(rows.map(r=>[r.day,{[quote]:r.rate}]))});
  }
  return {db,handle};
}
