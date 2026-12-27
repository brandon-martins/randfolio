// Vercel runs every file in this folder as a function. All the work is in the server package, which
// the build compiles to server/dist; this file only hands requests to it.
export { default } from '../server/dist/vercel.js';
