/** HorizonView als App auf dem Gerät. Geht nur an einer eigenen Adresse: die der Seitenleiste ändert sich. */
interface Prompt extends Event {
	prompt(): Promise<unknown>;
}
export type InstallState = 'sidebar' | 'installed' | 'ready' | 'apple' | 'insecure' | 'manual';

/** Was geht an dieser Adresse mit diesem Browser? */
export function installState(o: { ingress: boolean; standalone: boolean; prompt: boolean; secure: boolean; agent: string; touches: number }): InstallState {
	if (o.ingress) return 'sidebar';
	if (o.standalone) return 'installed';
	if (o.prompt) return 'ready';
	// iPads geben sich als Mac aus
	if (/iPhone|iPad|iPod/.test(o.agent) || (/Macintosh/.test(o.agent) && o.touches > 1)) return 'apple';
	return o.secure ? 'manual' : 'insecure';
}

class Install {
	private prompt = $state.raw<Prompt>();
	private standalone = $state(matchMedia('(display-mode: standalone)').matches);
	state = $derived(installState({ ingress: this.ingress, standalone: this.standalone, prompt: Boolean(this.prompt), secure: window.isSecureContext, agent: navigator.userAgent, touches: navigator.maxTouchPoints }));

	private get ingress() {
		return location.pathname.includes('/api/hassio_ingress/') || window.parent !== window;
	}
	/** Früh aufrufen, der Browser meldet sich nur einmal */
	start() {
		if (this.ingress) return;
		const link = document.createElement('link');
		link.rel = 'manifest';
		link.href = './app.webmanifest';
		link.crossOrigin = 'use-credentials';
		document.head.append(link);
		addEventListener('beforeinstallprompt', (e) => {
			e.preventDefault();
			this.prompt = e as Prompt;
		});
		addEventListener('appinstalled', () => ((this.prompt = undefined), (this.standalone = true)));
	}
	async run() {
		await this.prompt?.prompt();
		this.prompt = undefined;
	}
}
export const install = new Install();
