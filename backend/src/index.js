import 'dotenv/config';
import { app } from './app.js';
import { getConfig } from './config.js';
import { prepareDatabase } from './setup.js';

await prepareDatabase();
const { port } = getConfig();
app.listen(port, () => {
  console.log(`API Creativa en http://localhost:${port}`);
});
