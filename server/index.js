import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStudioServer } from './app.js';
import { loadLocalEnv } from './loadEnv.js';

const serverDirectory = dirname(fileURLToPath(import.meta.url));
const projectRoot = dirname(serverDirectory);
loadLocalEnv(projectRoot);

const databasePath =
  process.env.DATABASE_PATH || join(serverDirectory, 'data', 'pixel-cat-studio.sqlite');
const port = Number(process.env.PORT || 3001);
const host = process.env.HOST || '127.0.0.1';

const server = createStudioServer(databasePath);

server.listen(port, host, () => {
  console.log(`Pixel Cat Studio API listening on http://${host}:${port}`);
  console.log(`SQLite database: ${databasePath}`);
});
