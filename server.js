import { createRequire } from 'module';
const require = createRequire(import.meta.url);

// Start the production server
const { default: app, env } = require('./dist/boot.js');

const { serve } = require('@hono/node-server');
const { serveStaticFiles } = require('./dist/boot.js');

// Serve static files
serveStaticFiles(app);

const port = parseInt(process.env.PORT || '3000');
serve({ fetch: app.fetch, port }, () => {
  console.log(`Server running on http://localhost:${port}/`);
});

// Start Telegram bot after a delay
setTimeout(async () => {
  try {
    const { initBot } = require('./dist/boot.js');
    await initBot();
  } catch (err) {
    console.error('[Server] Failed to start bot:', err.message);
  }
}, 3000);
