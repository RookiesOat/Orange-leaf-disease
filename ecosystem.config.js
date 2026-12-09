/**
 * PM2 config for "ส้มดี" (SomDee) on a Windows server, port 3344 (3000 is taken by another app).
 *
 *   npm run build
 *   pm2 start ecosystem.config.js
 *   pm2 reload orange-leaf-disease     # zero-downtime restart after the next build
 *   pm2 save
 *
 * Runs the Next.js CLI file directly with Node (not `npm start`), so Windows does not
 * spawn an extra cmd.exe window per instance and PM2 can run it in cluster mode.
 *
 * No secrets here: DATABASE_URL, AUTH_SECRET and DEMO_LOGIN are read from `.env`
 * by Next.js at startup (cwd is pinned to this folder below).
 */
const fs = require("node:fs");
const path = require("node:path");

const LOG_DIR = path.join(__dirname, "logs");
// PM2 does not create missing log folders.
fs.mkdirSync(LOG_DIR, { recursive: true });

module.exports = {
  apps: [
    {
      name: "orange-leaf-disease",
      cwd: __dirname, // so .env and .next are found even if pm2 is started from another folder
      script: "./node_modules/next/dist/bin/next",
      args: "start -p 3344 -H 0.0.0.0",
      exec_mode: "cluster",
      instances: 2,
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        PORT: 3344,
      },
      out_file: path.join(LOG_DIR, "pm2-out.log"),
      error_file: path.join(LOG_DIR, "pm2-error.log"),
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      merge_logs: true,
    },
  ],
};
