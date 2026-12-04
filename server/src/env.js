// Carga server/.env si existe (en tu compu). En el hosting las variables se ponen en su panel
// y este archivo no existe, así que el servidor arranca igual.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(file)) process.loadEnvFile(file);
