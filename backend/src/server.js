import 'dotenv/config';
import app from './app.js';
import { PORT } from './config.js';

app.listen(PORT, () => {
  console.log(`AbesCloud backend listening on port ${PORT}`);
});
