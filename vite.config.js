import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Version déployée (commit Vercel) : rattachée aux erreurs envoyées au suivi.
const release = (process.env.VERCEL_GIT_COMMIT_SHA ?? 'local').slice(0, 7);

export default defineConfig({
  plugins: [react()],
  define: { __APP_RELEASE__: JSON.stringify(release) },
});
