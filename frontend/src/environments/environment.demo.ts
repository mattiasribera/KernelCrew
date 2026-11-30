export const environment = {
  production: true,
  // Portfolio demo build only (environment.demo.ts): wake the sleeping API early.
  demo: true,
  // Same-origin path: the hosting layer (vercel.json) proxies /api to the Laravel API.
  apiUrl: '/api/v1'
};
