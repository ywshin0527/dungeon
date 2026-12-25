import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// 결과물은 dist/index.html 파일 하나로 나온다 (서버 없이도 배포 가능)
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
});
