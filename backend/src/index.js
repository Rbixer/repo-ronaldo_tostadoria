import 'dotenv/config';
import { app } from './app.js';
import { getConfig } from './config.js';
import { getPool } from './db.js';
import { getSettings } from './domain.js';
import { connectScale } from './scale/bridge.js';
import { prepareDatabase } from './setup.js';

await prepareDatabase();
const saved = await getSettings(getPool());
if (saved.scale_mode !== 'webserial') {
  await connectScale({
    mode: saved.scale_mode || 'simulator',
    portPath: saved.scale_port,
    baudRate: saved.scale_baud,
    unit: saved.scale_unit,
  });
}
const { port } = getConfig();
app.listen(port, () => {
  console.log(`API Creativa en http://localhost:${port}`);
});
