// Netlify Function: runs the same Express app as a serverless function.
import serverless from 'serverless-http';
import app from '../src/app.js';

export const handler = serverless(app);
