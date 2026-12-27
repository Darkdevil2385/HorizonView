/// <reference types="svelte" />
/// <reference types="vite/client" />
declare module '*?worker&url' {
	const url: string;
	export default url;
}
/** Wo ein Text vorkommt, eine Ziffer je Eintrag in `en.ts`, siehe vite.config.ts */
declare module 'virtual:areas' {
	const areas: string;
	export default areas;
}
