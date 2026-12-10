// Netlify Function: runs the same Express app as a serverless function.
import serverless from 'serverless-http';
import app from '../../server/app.js';

export const handler = serverless(app);
