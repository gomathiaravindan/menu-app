// Builds on app.json. Android release builds block plain http:// by default; a test build whose
// backend is an http:// address on the home Wi-Fi (see eas.json) needs it allowed. Builds that use an
// https:// backend keep the default (blocked).
const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? '';
const allowHttp = apiUrl.startsWith('http://');

module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins ?? []),
    ['expo-build-properties', { android: { usesCleartextTraffic: allowHttp } }],
  ],
});
