// [MÔN 1: FRONT-END IN4529 Chương 6] Cấu hình Vite + React 18 build chuẩn
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5175, strictPort: false }
});
