export const environment = {
  production: true,
  // Same-origin path: the hosting layer (vercel.json) proxies /api to the Laravel API.
  // Portfolio demo build only (environment.demo.ts): wake the sleeping API early.
  demo: false,
  apiUrl: '/api/v1'
};
