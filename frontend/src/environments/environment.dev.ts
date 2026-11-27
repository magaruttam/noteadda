export const environment = {
  production: false,
  // Relative URL: requests go to the Angular dev server (same origin as the app),
  // which proxies /api to the backend via proxy.conf.json. This keeps the
  // HttpOnly auth cookie same-site regardless of localhost vs 127.0.0.1.
  apiBaseUrl: '/api/v1',
};
