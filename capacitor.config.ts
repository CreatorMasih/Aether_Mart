import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.aethermart.app',
  appName: 'Aether Mart',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    allowNavigation: [
      'aether-mart.onrender.com',
      'aether-mart-six.vercel.app',
      '*.tile.openstreetmap.org',
      'nominatim.openstreetmap.org',
      'router.project-osrm.org',
    ],
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
