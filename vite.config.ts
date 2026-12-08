import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteStaticCopy } from 'vite-plugin-static-copy';

const cesium = 'node_modules/cesium/Build/Cesium';

export default defineConfig({
  plugins: [
    react(),
    viteStaticCopy({
      // v4 keeps directory structure: strip node_modules/cesium/Build/Cesium so files land at /cesiumStatic/<dir>/…
      targets: ['Workers', 'ThirdParty', 'Assets', 'Widgets'].map((d) => ({ src: `${cesium}/${d}`, dest: 'cesiumStatic', rename: { stripBase: 4 } })),
    }),
  ],
  define: { CESIUM_BASE_URL: JSON.stringify('/cesiumStatic') },
});
