import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// 원본 페이지는 app/index.html, 결과물은 dist/index.html 파일 하나.
// npm run build가 결과물을 최상위 index.html로 복사하고, GitHub Pages가 그 파일을 배포한다
export default defineConfig({
  root: 'app',
  base: './',
  plugins: [viteSingleFile()],
  server: { fs: { allow: ['..'] } },
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 4000 },
});
