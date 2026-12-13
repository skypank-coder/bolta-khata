import { createServer } from 'node:http';
import { join } from 'node:path';
import { createHandler, sweepGuests } from './app.ts';
import { openDb } from './db.ts';

/** One process serves the app and the API. Nothing to configure: every setting has a default. */
const argPort = process.argv.indexOf('--port');
const PORT = Number(process.env.PORT ?? (argPort > 0 ? process.argv[argPort + 1] : 3000));
const DATA_DIR = process.env.DATA_DIR ?? 'data';
const DIST_DIR = process.env.DIST_DIR ?? 'dist';

const db = openDb(join(DATA_DIR, 'bolta-khata.db'));
sweepGuests(db);
setInterval(() => sweepGuests(db), 60 * 60 * 1000).unref();
createServer(createHandler(db, DIST_DIR)).listen(PORT, () => {
  console.log(`Bolta Khata on http://localhost:${PORT}  (data: ${DATA_DIR}, app: ${DIST_DIR})`);
});

/**
 * Free hosts put an idle app to sleep, and waking it takes up to a minute: a bad first visit.
 * When the host gives us our public address (Render sets RENDER_EXTERNAL_URL), visit our own
 * health check every 10 minutes through it, so the app is awake for whoever opens the link.
 * The scheduled GitHub ping stays as a second line. Set KEEP_AWAKE=0 to turn this off.
 */
const PUBLIC_URL = process.env.KEEP_AWAKE_URL || process.env.RENDER_EXTERNAL_URL;
if (PUBLIC_URL && process.env.KEEP_AWAKE !== '0') {
  const ping = () => fetch(new URL('/api/health', PUBLIC_URL), { signal: AbortSignal.timeout(30_000) }).catch(() => {});
  setInterval(ping, 10 * 60 * 1000).unref();
  console.log(`Keeping ${PUBLIC_URL} awake (health check every 10 minutes)`);
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    db.close();
    process.exit(0);
  });
}
