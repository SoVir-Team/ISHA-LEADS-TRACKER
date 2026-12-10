// Runs the API as a normal Node server: local development or a future VPS.
import app from './app.js';

const port = process.env.API_PORT || 5000;
app.listen(port, () => console.log(`API running on http://localhost:${port}/api`));
