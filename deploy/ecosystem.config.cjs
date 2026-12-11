// PM2 runs two copies of the API for the `isha` user (one per CPU core) on 127.0.0.1:5001 and :5002.
// Nginx spreads requests over both, so a deploy can restart them one at a time with no downtime.
// This is the `isha` user's own PM2 (service pm2-isha); other users' PM2 apps are separate.
// Secrets are read from shared/app.env, which GitHub Actions rewrites on every deploy.
const path = require('node:path');

const release = path.join(__dirname, '..'); // this release's folder: ~/isha-leads/releases/<sha>
const root = path.join(release, '..', '..'); // ~/isha-leads

module.exports = {
  apps: [1, 2].map((n) => ({
    name: `isha-leads-api-${n}`,
    cwd: release,
    script: 'backend/src/index.js',
    node_args: `--env-file=${path.join(root, 'shared', 'app.env')}`,
    env: {
      NODE_ENV: 'production',
      LISTEN_HOST: '127.0.0.1',
      API_PORT: String(5000 + n),
      DB_POOL_SIZE: '10',
    },
    max_memory_restart: '400M',
    kill_timeout: 15000, // time to finish open requests (backend/src/lib/shutdown.js)
    exp_backoff_restart_delay: 200,
    time: true,
  })),
};
