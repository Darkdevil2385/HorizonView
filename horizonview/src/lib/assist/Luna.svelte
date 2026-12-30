<script module lang="ts">
	import { CAT, sit } from '$cat';
	import { ANIMALS, type Animal } from './animals';
	import { loadPicture } from '$lib/particles/model';
	import { cloudOf, pictureOf } from './luna';
	import { animalPicture, ownPicture } from './own';

	/** `own`: Name eines Tiers oder Adresse eines eigenen Bilds, leer: die Katze */
	const load = async (own: string) => {
		const animal = Object.hasOwn(ANIMALS, own) ? ANIMALS[own as Animal] : undefined;
		const picture = animal ? animalPicture(await loadPicture(animal.src), animal.body) : own ? ownPicture(await loadPicture(own)) : await pictureOf(sit, CAT);
		return { own, picture, cloud: cloudOf(picture) };
	};
	let kept: { own: string; model: ReturnType<typeof load> } | undefined;
	/** Kein Netz: beim nächsten Mal wieder versuchen */
	function model(own: string) {
		if (kept?.own !== own) kept = { own, model: load(own) };
		const mine = kept;
		return mine.model.catch((e) => {
			if (kept === mine) kept = undefined;
			throw e;
		});
	}
</script>

<script lang="ts">
	/** Ein Lichtschweif fliegt über dem Dashboard. Ruft man ihn, entsteht am Ziel die sitzende Katze. Er nimmt keine Tipps an. */
	import { theme } from '$lib/theme.svelte';
	import { untrack } from 'svelte';
	import { airOf } from './air.svelte';
	import { colorsOf, lightOf } from './assist';
	import { assist } from './assist.svelte';
	import { Comet, PATH, Sparks } from './comet';
	import { blink, lunaOf, placeOf, plainOf, type Luna } from './luna';

	const air = airOf();
	let ready = $state.raw<Awaited<ReturnType<typeof load>>>();
	/** Solange noch keins gewählt ist, bleibt es die Katze */
	const own = $derived.by(() => {
		const { form, cut, image } = assist.config;
		return form === 'image' ? cut || image || '' : form && Object.hasOwn(ANIMALS, form) ? form : '';
	});
	$effect(() => {
		let [wanted, timer] = [true, 0];
		const src = own;
		const take = (m: typeof ready) => wanted && (ready = m);
		const ask = () => model(src).then(take, () => {
			if (!wanted) return;
			timer = window.setTimeout(ask, 20_000);
			// Das eigene Bild gibt es nicht mehr: bis dahin die Katze
			if (src && !untrack(() => ready)) void load('').then((m) => untrack(() => ready) || take(m), () => {});
		});
		void ask();
		return () => ((wanted = false), clearTimeout(timer));
	});
	const light = $derived(lightOf(colorsOf(assist.config, theme.world?.dots)));
	/** So oft ging die Grafikkarte verloren, z. B. nach dem Aufwecken. Nach dem dritten Mal ohne sie. */
	let lost = $state(0);
	const comet = new Comet();
	const sparks = new Sparks();
	const path = new Float32Array(PATH * 2);

	/** Ohne Abhängigkeiten: Eine geänderte Einstellung darf hier nicht neu beginnen, die Zeichenfläche ist nach dem Aufräumen verbraucht */
	const run = (canvas: HTMLCanvasElement) => untrack(() => start(canvas));
	function start(canvas: HTMLCanvasElement) {
		const { picture, cloud } = ready!;
		const { tall } = picture.body;
		let luna: Luna;
		try {
			luna = (lost < 3 ? lunaOf(canvas, picture, cloud) : undefined) ?? plainOf(canvas, picture);
		} catch (error) {
			// Die Grafikkarte kann es nicht: gleich ohne sie, auf einer neuen Zeichenfläche
			console.warn('Gestalt ohne Grafikkarte', error);
			lost = 3;
			return;
		}
		let [raf, last, drawn, clock, talk, unit, zoom, asked, sharp, slow, frames, shown, flip] = [0, performance.now(), 0, performance.now() / 1000, 0, 0, 1, -1e6, 1, 16, 0, true, false];
		let turned = Boolean(assist.config.mirror);
		let place: { x: number; y: number } | undefined;
		const frame = (now: number) => {
			raf = requestAnimationFrame(frame);
			const { still, hidden } = air;
			const quiet = still ? 120 : comet.form === 1 && assist.seat ? 31 : 0;
			// Sitzt oder ruht sie, reichen wenige Bilder
			if (now - drawn < quiet) return;
			const gap = now - last;
			const dt = Math.min(0.1, gap / 1000);
			last = drawn = now;
			// Kommt das Gerät nicht mit, wird gröber gezeichnet
			if (!quiet && gap < 250 && !comet.away) {
				slow += (gap - slow) * 0.03;
				if (++frames > 90 && slow > 27 && sharp > 0.5) [sharp, slow, frames] = [sharp * 0.75, 16, 0];
			}
			const [w, h] = [innerWidth, innerHeight];
			const seat = hidden ? undefined : assist.seat;
			const base = Math.max(46, Math.min(92, Math.min(w, h) * 0.1)) * ((assist.config.size ?? 100) / 100);
			// Über einem hohen Fenster bleibt weniger Platz
			const goal = seat ? Math.max(24, Math.min(base, (seat.y - 6) / (tall * (1 + Math.max(0, assist.config.lift ?? 0) / 100) + 0.1))) : base;
			unit += (goal - unit) * (still || !unit ? 1 : 1 - Math.exp(-4 * dt));
			const sky = { w, h, unit, speed: Math.max(130, w * 0.24) * ((assist.config.speed ?? 100) / 100), roam: air.roam };
			if (seat) {
				// Beim Umstellen von „Spiegeln“ gleich zu sehen
				if (turned !== Boolean(assist.config.mirror)) [turned, place] = [!turned, undefined];
				const wish = placeOf(seat, unit, w, picture.body, assist.config.mirror);
				wish.y -= ((assist.config.lift ?? 0) / 100) * tall * unit;
				if (comet.form === 0 || !place) [place, flip] = [{ x: wish.x, y: wish.y }, wish.flip];
				else {
					// Das Fenster wächst mit dem Gespräch, sie bleibt auf der Kante
					const k = still ? 1 : 1 - Math.exp(-9 * dt);
					place = { x: place.x + (wish.x - place.x) * k, y: place.y + (wish.y - place.y) * k };
				}
			}
			const world = { ...sky, seat: seat && place };
			if (still) (comet.jump(world), sparks.clear());
			else ((clock += dt), comet.step(dt, world));
			const visible = !hidden && !comet.away && comet.shown > 0;
			if (visible !== shown) canvas.style.visibility = (shown = visible) ? 'visible' : 'hidden';
			if (!visible) return void sparks.clear();
			// Die ganze Seite kann verkleinert sein, siehe `--scale`
			if (now - asked > 700) {
				asked = now;
				zoom = Number.parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
			}
			const k = Math.min(devicePixelRatio, 2) * sharp;
			const [cw, ch] = [Math.round(w * k), Math.round(h * k)];
			if (canvas.width !== cw || canvas.height !== ch) [canvas.width, canvas.height] = [cw, ch];
			const [sw, sh] = [`${w / zoom}px`, `${h / zoom}px`];
			if (canvas.style.width !== sw || canvas.style.height !== sh) [canvas.style.width, canvas.style.height] = [sw, sh];
			comet.path(path, k);
			if (!still) sparks.step(dt, comet, path, unit, k);
			const { mood } = assist;
			const voice = mood === 'speaking' ? 0.5 + 0.5 * Math.sin(now / 77) * Math.sin(now / 189 + 1) : mood === 'thinking' ? 0.25 + 0.2 * Math.sin(now / 400) : mood === 'listening' ? 0.15 + assist.level * 0.85 : 0;
			talk += (voice - talk) * Math.min(1, dt * 14);
			luna.paint({ t: clock, form: comet.form, path, x: (place?.x ?? 0) * k, y: (place?.y ?? 0) * k, unit: unit * k, flip, shown: comet.shown * ((assist.config.light ?? 100) / 100), bare: assist.config.look === 'light', lid: still ? 0 : blink(clock), talk, ink: air.ink, ...light, dust: sparks.dust, grains: sparks.count });
		};
		const gone = (e: Event) => (e.preventDefault(), lost++);
		canvas.addEventListener('webglcontextlost', gone);
		raf = requestAnimationFrame(frame);
		return () => {
			canvas.removeEventListener('webglcontextlost', gone);
			cancelAnimationFrame(raf);
			luna.free();
		};
	}
</script>

{#if ready}{#key ready}{#key lost}<canvas aria-hidden="true" {@attach run}></canvas>{/key}{/key}{/if}

<style>
	/* Über Fenstern und Bildschirmschoner, unter Klingeln und Durchsagen */
	canvas {
		position: fixed;
		z-index: 81;
		inset: 0 auto auto 0;
		pointer-events: none;
	}
</style>
