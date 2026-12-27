import { defineConfig } from 'vite';

/** Server mit allen Paketen in einer Datei: das Add-on braucht kein npm mehr */
export default defineConfig({
	publicDir: false,
	ssr: { noExternal: true },
	build: {
		ssr: 'server/index.ts',
		outDir: 'build',
		emptyOutDir: false,
		target: 'node22',
		license: { fileName: 'packages.json' },
		rollupOptions: { output: { entryFileNames: 'server.mjs' } }
	}
});
