// @ts-check
import { createRequire, syncBuiltinESMExports } from 'node:module';
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

/**
 * Fallback to a loopback interface when `os.networkInterfaces()` throws a system
 * error (e.g. `ERR_SYSTEM_ERROR` / EACCES from `uv_interface_addresses` in
 * restricted Linux/Android/container environments) so Vite's `resolveServerUrls`
 * does not crash when listening on `0.0.0.0`.
 */
function ensureSafeNetworkInterfaces() {
  const require = createRequire(import.meta.url);
  const os = require('node:os');
  const patchedKey = Symbol.for('dosplayzone.safeNetworkInterfaces');
  if (/** @type {any} */ (os.networkInterfaces)[patchedKey]) return;

  const originalNetworkInterfaces = os.networkInterfaces;
  /** @type {typeof os.networkInterfaces} */
  const safeNetworkInterfaces = () => {
    try {
      return originalNetworkInterfaces.call(os);
    } catch (err) {
      const sysErr = /** @type {{ code?: string; syscall?: string } | null} */ (
        typeof err === 'object' ? err : null
      );
      if (sysErr?.code === 'ERR_SYSTEM_ERROR' || sysErr?.syscall === 'uv_interface_addresses') {
        return {
          lo: [
            {
              address: '127.0.0.1',
              netmask: '255.0.0.0',
              family: 'IPv4',
              mac: '00:00:00:00:00:00',
              internal: true,
              cidr: '127.0.0.1/8',
            },
          ],
        };
      }
      throw err;
    }
  };

  Object.defineProperty(safeNetworkInterfaces, patchedKey, { value: true });
  Object.defineProperty(os, 'networkInterfaces', {
    value: safeNetworkInterfaces,
    writable: true,
    enumerable: true,
    configurable: true,
  });
  syncBuiltinESMExports();
}

ensureSafeNetworkInterfaces();

// https://astro.build/config
export default defineConfig({
  devToolbar: {
    enabled: false,
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
  },
  vite: {
    plugins: [tailwindcss()],
    server: {
      allowedHosts: true,
      hmr: false,
      watch: {
        ignored: ['**/public/emulators/**', '**/public/games/**', '**/.playwright-cli/**'],
      },
    },
  },
});

