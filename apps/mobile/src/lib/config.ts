/** Public API base URL, set via EXPO_PUBLIC_API_URL (see .env.example). Never put secrets here. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000').replace(
  /\/$/,
  '',
);
