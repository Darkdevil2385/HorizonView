<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { domainOf, iconOf, isOn, nameOf, number, stateText } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { locale, t } from '$lib/i18n';
	import { newId } from '$lib/layout/tree';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Fields from '../../editor/Fields.svelte';
	import type { Field } from '../types';
	import { GROUPS, SHAPES } from './furniture';
	import Palette, { type Pick as Pieces } from './Palette.svelte';
	import type { Drop } from './carry.svelte';
	import Devices from './Devices.svelte';
	import Mark from './Mark.svelte';
	import Piece from './Piece.svelte';
	import { addCorner, angleTo, areaOf, asksValue, boundsOf, cornersOf, dropCorner, dropRoom, ends, frameOf, GRID, imageAt, imageBox, imageTurn, inside, LEAST, leaf, linesOf, meters, middle, moveCorner, moveEdge, moveRoom, moveWall, nearWall, notch, onGrid, OPENINGS, rect, reshape, resizeItem, resizeRoom, sizeAt, snapBy, textOf, tidy, wallsOf, type Backdrop, type Box, type Floor, type Item, type Opening, type Point } from './plan';
	import { loose, missing, newFloor, placeAll, sizeOf, spread, startPlan, windowsFor } from './start';
	import { path } from './view';

	/** Große Zeichenfläche: Räume aufziehen, Fenster und Türen in die Wände setzen, Geräte verteilen */
	let { config, change, onclose }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void; onclose: () => void } = $props();
	const floors = $derived((config.floors ?? []) as Floor[]);
	let open = $state<string>();
	const floor = $derived(floors.find((f) => f.id === open) ?? floors[0]);

	type Tool = 'pick' | 'room' | 'window' | 'door' | 'thing' | 'item' | 'image';
	type Kind = 'room' | 'opening' | 'thing' | 'item';
	const TOOLS: Record<Tool, [name: string, icon: string, help: string]> = {
		pick: ['Auswählen', 'mdi:cursor-default-outline', 'Tippe etwas an, um es zu ändern, und zieh es an seine Stelle. Leere Fläche ziehen verschiebt den Plan.'],
		room: ['Raum', 'mdi:vector-square-plus', 'Zieh ein Rechteck auf. Es rastet an den Nachbarräumen ein.'],
		window: ['Fenster', 'mdi:window-closed-variant', 'Tippe auf eine Wand.'],
		door: ['Tür', 'mdi:door', 'Tippe auf eine Wand.'],
		thing: ['Geräte', 'mdi:lightbulb-outline', 'Tippe ein Gerät oder einen Sensor an oder zieh ihn mit der Maus auf den Plan. Es geht überall, auch ohne Raum.'],
		item: ['Elemente', 'mdi:sofa-outline', 'Tippe ein Element an oder zieh es mit der Maus auf den Plan. Es geht überall, auch ohne Raum.'],
		image: ['Bild', 'mdi:image-outline', 'Zieh das Bild an seine Stelle, am Punkt unten rechts änderst du die Größe.']
	};
	let tool = $state<Tool>('pick');
	let chosen = $state.raw<{ kind: Kind; id: string }>();
	let corner = $state(-1);
	let edge = $state(-1);
	let square = $state(true);
	/** Wand gemeinsam mit den Nachbarräumen verschieben */
	let joined = $state(true);
	const room = $derived(chosen?.kind === 'room' ? floor?.rooms.find((r) => r.id === chosen!.id) : undefined);
	const opening = $derived(chosen?.kind === 'opening' ? floor?.openings.find((o) => o.id === chosen!.id) : undefined);
	const thing = $derived(chosen?.kind === 'thing' ? floor?.things.find((x) => x.id === chosen!.id) : undefined);
	const item = $derived(chosen?.kind === 'item' ? floor?.items?.find((x) => x.id === chosen!.id) : undefined);
	const pick = (kind?: Kind, id = '') => ((chosen = kind && { kind, id }), (corner = edge = -1));
	const use = (next: Tool) => ((tool = next), pick());
	const edit = (fn: (f: Floor) => void, key?: string) => {
		const id = floor?.id;
		change((c) => {
			const f = (c.floors as Floor[] | undefined)?.find((x) => x.id === id);
			if (f) fn(f);
		}, key && `plan-${key}`);
	};
	const nameOfRoom = (r: Floor['rooms'][number]) => r.name || ha.areas.find((a) => a.area_id === r.area)?.name || t('Raum');

	// ---------- Ausschnitt ----------
	let [width, height] = $state([0, 0]);
	let view = $state.raw({ x: -100, y: -100, w: 1200 });
	/** Zentimeter je Bildpunkt */
	const unit = $derived(view.w / (width || 1));
	const tall = $derived(height * unit);
	function whole() {
		if (!floor || !width) return;
		const image = floor.image?.ratio ? { ...floor.image, keep: true } : undefined;
		const b = frameOf({ ...floor, image });
		// Oben liegen die Werkzeuge, am Handy unten die Knöpfe zum Vergrößern
		const [top, bottom] = [74, width < 500 ? 56 : 18];
		const w = Math.max(400, (b.w * width) / Math.max(60, width - 96), ((b.h * 1.06) / Math.max(60, height - top - bottom)) * width);
		view = { x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - ((height + top - bottom) / 2) * (w / width), w };
	}
	let shown = '';
	$effect(() => {
		if (floor && width && shown !== `${floor.id} ${width > 700}`) {
			shown = `${floor.id} ${width > 700}`;
			whole();
		}
	});
	function zoom(by: number, x = width / 2, y = height / 2) {
		const w = Math.min(8000, Math.max(200, view.w * by));
		view = { x: view.x + (x * (view.w - w)) / width, y: view.y + (y * (view.w - w)) / width, w };
	}
	let canvas = $state<SVGSVGElement>();
	/** Das ganze Dashboard ist vergrößert, deshalb wird im Verhältnis gerechnet */
	function spot(e: { clientX: number; clientY: number }): { px: Point; cm: Point } {
		const r = canvas!.getBoundingClientRect();
		const px: Point = [((e.clientX - r.left) / r.width) * width, ((e.clientY - r.top) / r.height) * height];
		return { px, cm: [view.x + px[0] * unit, view.y + px[1] * unit] };
	}

	// ---------- Zeigen und Ziehen ----------
	interface Held { what: string; id: string; i: number; from: Point; px: Point; before: Floor; view: typeof view; moved: boolean; key: string }
	let held: Held | undefined;
	let draft = $state.raw<Box>();
	let ghost = $state.raw<Opening>();
	const fingers = new Map<number, Point>();
	let pinch: { far: number; w: number } | undefined;
	let count = 0;
	const reach = $derived(11 * unit);

	function down(e: PointerEvent) {
		if (e.button > 1 || !floor) return;
		const { px, cm } = spot(e);
		fingers.set(e.pointerId, px);
		(document.activeElement as HTMLElement | null)?.blur();
		canvas!.setPointerCapture(e.pointerId);
		if (fingers.size === 2) {
			const [a, b] = [...fingers.values()];
			pinch = { far: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, w: view.w };
			held = undefined;
			draft = undefined;
			return;
		}
		const [what = '', id = '', i = '0'] = ((e.target as Element).closest<SVGElement>('[data-hit]')?.dataset.hit ?? '').split(':');
		held = { what: e.button === 1 ? '' : what, id, i: Number(i), from: cm, px, before: JSON.parse(JSON.stringify(floor)), view, moved: false, key: `drag-${++count}` };
		if (tool === 'room') held.what = 'draw';
		else if (tool === 'window' || tool === 'door') held.what = 'put';
		else if (tool !== 'image') {
			if (what === 'room' && chosen?.id !== id) pick('room', id);
			else if (what === 'opening' || what === 'thing' || what === 'item') {
				pick(what, id);
				// Festgestelltes lässt sich wählen, aber nicht versehentlich verschieben
				if ([...floor.things, ...(floor.items ?? [])].find((x) => x.id === id)?.fixed) held.what = 'stay';
			}
			else if (what === 'corner') ((corner = held.i), (edge = -1));
			else if (what === 'edge') ((edge = held.i), (corner = -1));
		}
	}
	function move(e: PointerEvent) {
		const { px, cm } = spot(e);
		if (fingers.has(e.pointerId)) fingers.set(e.pointerId, px);
		if (pinch && fingers.size === 2) {
			const [a, b] = [...fingers.values()];
			const w = Math.min(8000, Math.max(200, (pinch.w * pinch.far) / (Math.hypot(a[0] - b[0], a[1] - b[1]) || 1)));
			return zoom(w / view.w, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
		}
		if (!held && (tool === 'window' || tool === 'door')) return void (ghost = put(cm, tool));
		if (!held) return;
		if (!held.moved && Math.hypot(px[0] - held.px[0], px[1] - held.px[1]) < 4) return;
		held.moved = true;
		const [dx, dy] = [cm[0] - held.from[0], cm[1] - held.from[1]];
		const { what, id, i, before, key } = held;
		/** Immer vom Stand vor dem Ziehen aus rechnen, sonst summieren sich die Rundungen */
		const redo = (fn: (f: Floor) => void) => edit((f) => (Object.assign(f, JSON.parse(JSON.stringify(before))), fn(f)), key);
		const own = before.rooms.find((r) => r.id === (what === 'room' ? id : chosen?.id));
		if (what === 'draw') return void (draft = drawn(held.from, cm));
		if (what === 'put') return void (ghost = put(cm, tool as 'window' | 'door'));
		if (tool === 'image' && before.image) {
			const image = before.image;
			const b = imageBox(image);
			return redo((f) => Object.assign(f.image!, what === 'grow' ? imageAt(image, { ...b, w: Math.max(100, b.w + dx) }) : { x: Math.round(image.x + dx), y: Math.round(image.y + dy) }));
		}
		if (what === 'room' && own) {
			const lines = linesOf(before.rooms, id);
			const [xs, ys] = [own.points.map((p) => p[0] + dx), own.points.map((p) => p[1] + dy)];
			return redo((f) => moveRoom(f, id, Math.round(dx + snapBy(xs, lines.x, reach)), Math.round(dy + snapBy(ys, lines.y, reach))));
		}
		if (what === 'corner' && own) {
			const lines = linesOf(before.rooms, own.id);
			const [x, y] = [own.points[i][0] + dx, own.points[i][1] + dy];
			const next = moveCorner(own.points, i, [x + snapBy([x], lines.x, reach), y + snapBy([y], lines.y, reach)], square);
			return valid(next) ? redo((f) => reshape(f, own.id, next)) : undefined;
		}
		if (what === 'edge' && own) {
			const [a, b] = [own.points[i], own.points[(i + 1) % own.points.length]];
			const lines = linesOf(before.rooms, own.id);
			// Die Wand nimmt ihre Nachbarn mit und darf an ihrer alten Stelle nicht kleben
			if (joined) ((lines.x = lines.x.filter((x) => Math.abs(x - a[0]) > 2)), (lines.y = lines.y.filter((y) => Math.abs(y - a[1]) > 2)));
			let [ex, ey] = [dx, dy];
			if (Math.abs(a[0] - b[0]) < 1) ex += snapBy([a[0] + dx], lines.x, reach);
			else if (Math.abs(a[1] - b[1]) < 1) ey += snapBy([a[1] + dy], lines.y, reach);
			if (joined) {
				const probe = JSON.parse(JSON.stringify(before)) as Floor;
				if (moveWall(probe, own.id, i, ex, ey).every((r) => valid(r.points))) redo((f) => void moveWall(f, own.id, i, ex, ey));
				return;
			}
			const next = moveEdge(own.points, i, ex, ey);
			return valid(next) ? redo((f) => reshape(f, own.id, next)) : undefined;
		}
		if (what === 'opening') {
			const o = before.openings.find((x) => x.id === id);
			const to = o && nearWall(before.rooms, [o.x + dx, o.y + dy], o.len);
			return to && redo((f) => Object.assign(f.openings.find((x) => x.id === id)!, { x: to.x, y: to.y, a: to.a }));
		}
		if (what === 'thing') {
			const x = before.things.find((x) => x.id === id);
			return x && redo((f) => Object.assign(f.things.find((k) => k.id === id)!, { x: onGrid(x.x + dx, 5), y: onGrid(x.y + dy, 5) }));
		}
		const piece = before.items?.find((x) => x.id === (what === 'item' ? id : chosen?.id));
		const set = (to: Partial<Item>) => redo((f) => Object.assign(f.items!.find((x) => x.id === piece!.id)!, to));
		if (piece && what === 'item') {
			// Gerade Kanten rasten an Wänden ein
			const lines = linesOf(before.rooms);
			const b = boundsOf(cornersOf(piece, sizeAt(piece, valueOf(piece))));
			const flat = !((piece.a ?? 0) % 90) && piece.kind !== 'text';
			const [x, y] = [b.x + dx, b.y + dy];
			return set(flat ? { x: Math.round(piece.x + dx + snapBy([x, x + b.w], lines.x, reach, 5)), y: Math.round(piece.y + dy + snapBy([y, y + b.h], lines.y, reach, 5)) } : { x: onGrid(piece.x + dx, 5), y: onGrid(piece.y + dy, 5) });
		}
		if (piece && what === 'spin') return set({ a: angleTo(piece, cm, e.shiftKey ? 1 : 15) || undefined });
		if (piece && what === 'size') {
			if (piece.kind !== 'text') return set(resizeItem(piece, i, cm, keeps(piece)));
			// Text wächst um seine Mitte
			const by = Math.hypot(cm[0] - piece.x, cm[1] - piece.y) / (Math.hypot(held.from[0] - piece.x, held.from[1] - piece.y) || 1);
			return set({ h: Math.min(400, Math.max(8, Math.round(piece.h * by))) });
		}
		view = { ...held.view, x: held.view.x - (px[0] - held.px[0]) * unit, y: held.view.y - (px[1] - held.px[1]) * unit };
	}
	function up(e: PointerEvent) {
		fingers.delete(e.pointerId);
		if (pinch) return void (fingers.size || (pinch = undefined));
		const h = held;
		held = undefined;
		if (!h || !floor) return;
		const { cm } = spot(e);
		if (h.what === 'draw') {
			// Nur getippt: ein Zimmer in üblicher Größe
			const b = h.moved ? drawn(h.from, cm) : { x: onGrid(h.from[0] - 200), y: onGrid(h.from[1] - 175), w: 400, h: 350 };
			draft = undefined;
			if (b.w >= LEAST && b.h >= LEAST) addRoom(b);
		} else if (h.what === 'put') {
			const o = put(cm, tool as 'window' | 'door');
			ghost = undefined;
			if (!o) return void (note = t('Hier ist keine Wand. Zeichne zuerst einen Raum.'));
			edit((f) => f.openings.push(o));
			tool = 'pick';
			pick('opening', o.id);
		} else if (h.moved && (h.what === 'corner' || h.what === 'edge')) {
			const id = chosen?.id;
			edit((f) => {
				const r = f.rooms.find((r) => r.id === id);
				if (r) r.points = tidy(r.points);
			}, h.key);
			if (h.what === 'edge' || corner >= (room?.points.length ?? 0)) corner = edge = -1;
		} else if (!h.moved && !h.what && (tool === 'pick' || tool === 'item' || tool === 'thing')) pick();
	}
	const cancel = (e: PointerEvent) => (fingers.delete(e.pointerId), (held = pinch = draft = ghost = undefined));
	const valid = (points: Point[]) => {
		const b = boundsOf(points);
		return b.w >= LEAST && b.h >= LEAST && areaOf(points) >= 0.2;
	};
	function drawn(from: Point, to: Point): Box {
		const lines = linesOf(floor!.rooms);
		const at = ([x, y]: Point): Point => [Math.round(x + snapBy([x], lines.x, reach)), Math.round(y + snapBy([y], lines.y, reach))];
		const [a, b] = [at(from), at(to)];
		return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]) };
	}
	/** Fenster oder Tür an der nächsten Wand, gleich mit einem passenden Kontakt aus dem Raum */
	function put(p: Point, kind: 'window' | 'door'): Opening | undefined {
		if (!floor) return;
		const len = OPENINGS[kind].len;
		const at = nearWall(floor.rooms, p, len);
		if (!at || at.far > Math.max(60, 34 * unit)) return;
		const o: Opening = { id: newId(), kind, x: at.x, y: at.y, a: at.a, len: Math.min(len, onGrid(at.long * 0.9)) };
		const home = floor.rooms.find((r) => r.area && (inside(p, r.points) || nearWall([r], [at.x, at.y])!.far < 3));
		if (home) {
			const { contacts, covers } = loose(floors, home, ha.registry, (id) => ha.get(id));
			const entity = contacts.find((id) => (ha.get(id)?.attributes.device_class === 'door') === (kind === 'door'));
			if (entity) o.entity = entity;
			if (kind === 'window' && covers[0]) o.cover = covers[0];
		}
		return o;
	}

	// ---------- Hinzufügen und Entfernen ----------
	let note = $state('');
	const free = $derived(ha.areas.filter((a) => !floors.some((f) => f.rooms.some((r) => r.area === a.area_id))));
	function addRoom(b: Box, area?: string) {
		const id = newId();
		edit((f) => f.rooms.push({ id, ...(area && { area }), points: rect(b.x, b.y, b.w, b.h) }));
		tool = 'pick';
		pick('room', id);
	}
	/** Rechts neben das, was schon da ist */
	function addArea(area: string) {
		const b = floor!.rooms.length ? boundsOf(floor!.rooms.flatMap((r) => r.points)) : { x: 0, y: 0, w: -50, h: 0 };
		const w = onGrid(Math.sqrt(sizeOf(ha.areas.find((a) => a.area_id === area)?.name ?? '') * 10_000 * 1.2));
		addRoom({ x: b.x + b.w + 50, y: b.y, w, h: onGrid(w / 1.2) }, area);
		whole();
	}
	/** Mitte der Ansicht oder wo losgelassen wurde. Mehrere hintereinander sollen sich nicht verdecken. */
	function placeFor(drop?: Drop, start?: Point): Point | undefined {
		if (!floor || !canvas) return;
		const area = canvas.getBoundingClientRect();
		if (drop && (drop.clientX < area.left || drop.clientX > area.right || drop.clientY < area.top || drop.clientY > area.bottom)) return;
		let [x, y] = drop ? spot(drop).cm : (start ?? [view.x + view.w / 2, view.y + tall / 2]);
		while (!drop && [...(floor.items ?? []), ...floor.things].some((k) => Math.hypot(k.x - x, k.y - y) < 25)) ((x += 40), (y += 40));
		return [onGrid(x, 5), onGrid(y, 5)];
	}
	/** Jede Entität geht überall hin. Nur beim Antippen hilft der Raum, in den sie gehört. */
	function addThing(entity: string, drop?: Drop) {
		const area = ha.area(entity);
		const home = floor!.rooms.find((r) => r.area && r.area === area);
		const at = placeFor(drop, home && spread(home.points, 1)[0]);
		if (!at) return;
		const id = newId();
		const domain = domainOf(entity);
		const show = domain === 'camera' ? 'picture' : domain === 'person' && ha.get(entity)?.attributes.entity_picture ? 'picture' : undefined;
		edit((f) => f.things.push({ id, entity, x: at[0], y: at[1], ...(show && { show }) }));
		pick('thing', id);
	}
	/** Bleibt stehen, wenn man mehrere nacheinander auflegt */
	const listed = $state({ kind: 'Alle', query: '' });
	/** So groß wie auf der Karte */
	const dot = $derived(Math.min(42, Math.max(21, 56 / unit)));
	const placed = $derived(new Set(floors.flatMap((f) => [...f.things, ...(f.items ?? [])].flatMap((x) => x.entity ?? []))));

	// ---------- Freie Elemente ----------
	const valueOf = (x: Item) => (x.entity && asksValue(x) ? stateText(ha.get(x.entity)) : '');
	const keeps = (x: Item) => x.kind === 'image' || Boolean(SHAPES[x.shape ?? '']?.keep);
	const nameOfItem = (x: Item) => x.name || textOf(x, valueOf(x)) || (x.entity && nameOf(ha.get(x.entity), x.entity)) || t(x.kind === 'image' ? 'Bild' : x.kind === 'area' ? (x.shape === 'round' ? 'Kreis' : 'Fläche') : x.kind === 'text' ? 'Text' : (SHAPES[x.shape ?? '']?.name ?? 'Element'));
	const ICONS: Record<Item['kind'], string> = { furniture: 'mdi:sofa-outline', text: 'mdi:format-text', area: 'mdi:vector-square', image: 'mdi:image-outline' };
	/** Alles Frei liegende zum Auswählen, auch wenn es übereinander liegt */
	const laid = $derived(floor ? [...(floor.items ?? []).toReversed().map((x) => ({ kind: 'item' as const, id: x.id, name: nameOfItem(x), icon: ICONS[x.kind], fixed: x.fixed })), ...floor.things.map((x) => ({ kind: 'thing' as const, id: x.id, name: x.name || nameOf(ha.get(x.entity), x.entity) || t('Knopf'), icon: x.icon || iconOf(ha.get(x.entity), x.entity), fixed: x.fixed }))] : []);
	function addPiece({ kind, shape }: Pieces, drop?: Drop) {
		const at = placeFor(drop);
		if (!at) return;
		const [x, y] = at;
		const id = newId();
		if (kind === 'button') {
			edit((f) => f.things.push({ id, icon: 'mdi:gesture-tap-button', name: t('Knopf'), x, y }));
			return pick('thing', id);
		}
		const s = SHAPES[shape ?? ''];
		const made: Item = kind === 'furniture' ? { id, kind, shape, x, y, w: s.w, h: s.h } : kind === 'text' ? { id, kind, x, y, w: 0, h: Math.max(18, onGrid(22 * unit, 2)), ...(shape ? { back: true } : { text: t('Text') }) } : kind === 'area' ? { id, kind, x, y, w: 200, h: shape ? 200 : 150, ...(shape ? { shape } : { r: 12 }) } : { id, kind, x, y, w: 200, h: 150 };
		edit((f) => {
			f.items ??= [];
			f.items.push(made);
		});
		pick('item', id);
	}
	/** Weiter oben heißt: später gezeichnet */
	const layer = (top: boolean) => {
		const id = chosen?.id;
		edit((f) => {
			const x = f.items?.find((x) => x.id === id);
			if (!x) return;
			const rest = f.items!.filter((k) => k !== x);
			f.items = top ? [...rest, x] : [x, ...rest];
		});
	};
	function changeItem(fn: (c: Config) => void, key?: string) {
		const [id, old] = [chosen?.id, item?.src];
		edit((f) => {
			const x = f.items?.find((x) => x.id === id);
			if (!x) return;
			const shape = x.shape;
			fn(x as unknown as Config);
			// Ein anderes Möbel bringt seine übliche Größe mit
			if (x.kind === 'furniture' && x.shape !== shape && SHAPES[x.shape ?? '']) Object.assign(x, { w: SHAPES[x.shape!].w, h: SHAPES[x.shape!].h });
		}, key && `item-${id}-${key}`);
		const src = item?.src;
		if (!src || src === old) return;
		const probe = new Image();
		// Seitenverhältnis vom Bild übernehmen
		probe.onload = () => edit((f) => {
			const x = f.items?.find((x) => x.id === id);
			if (x?.src === src) x.h = Math.max(10, Math.round((x.w * probe.naturalHeight) / probe.naturalWidth));
		}, key && `item-${id}-${key}`);
		probe.src = ha.url(src) ?? src;
	}
	const sizeItem = (to: { w?: number; h?: number }) => {
		const [id, lock] = [chosen?.id, item && keeps(item)];
		edit((f) => {
			const x = f.items?.find((x) => x.id === id);
			if (!x) return;
			const by = to.w ? to.w / x.w : to.h! / x.h;
			Object.assign(x, lock ? { w: Math.round(x.w * by), h: Math.round(x.h * by) } : to);
		});
	};
	/** Was Home Assistant im Raum kennt und noch fehlt */
	const lacking = $derived(room ? missing(floors, room, ha.registry) : []);
	const panes = $derived(room ? windowsFor(floor!, floors, room, ha.registry, (id) => ha.get(id)) : []);
	function fillRoom() {
		const [ids, add] = [lacking, panes];
		edit((f) => {
			const r = f.rooms.find((r) => r.id === chosen?.id);
			if (!r) return;
			spread(r.points, ids.length).forEach(([x, y], i) => f.things.push({ id: newId(), entity: ids[i], x, y }));
			f.openings.push(...add);
		});
	}
	const all = $derived(floor ? placeAll(floor, floors, ha.registry) : []);
	function remove() {
		if (!chosen) return;
		const { kind, id } = chosen;
		edit((f) => {
			if (kind === 'room') dropRoom(f, id);
			else if (kind === 'item') f.items = f.items?.filter((x) => x.id !== id);
			else if (kind === 'opening') f.openings = f.openings.filter((o) => o.id !== id);
			else f.things = f.things.filter((x) => x.id !== id);
		});
		pick();
	}
	function copy() {
		if (!room && !thing && !item) return;
		const id = newId();
		if (item) {
			edit((f) => {
				f.items ??= [];
				f.items.push({ ...JSON.parse(JSON.stringify(item)), id, x: item!.x + 40, y: item!.y + 40, fixed: undefined });
			});
			return pick('item', id);
		}
		if (room) {
			const b = boundsOf(room.points);
			const { area: _, ...rest } = JSON.parse(JSON.stringify(room));
			edit((f) => f.rooms.push({ ...rest, id, points: rest.points.map(([x, y]: Point) => [x + b.w, y]) }));
			pick('room', id);
		} else {
			edit((f) => f.things.push({ ...JSON.parse(JSON.stringify(thing)), id, x: thing!.x + 40, y: thing!.y + 40 }));
			pick('thing', id);
		}
	}
	const form = (fn: (points: Point[]) => Point[], key?: string) => {
		const id = chosen?.id;
		edit((f) => {
			const r = f.rooms.find((r) => r.id === id);
			if (r) reshape(f, r.id, fn(r.points));
		}, key);
	};
	function addFloor() {
		const f = newFloor(floors.length ? `${t('Stockwerk')} ${floors.length + 1}` : t('Erdgeschoss'));
		change((c) => (c.floors = [...(c.floors ?? []), f]));
		open = f.id;
		pick();
	}
	function dropFloor() {
		if (!floor || !confirm(t('„{name}“ mit allen Räumen löschen?', { name: floor.name }))) return;
		const id = floor.id;
		change((c) => (c.floors = c.floors.filter((f: Floor) => f.id !== id)));
		open = undefined;
		pick();
	}
	function restart() {
		if (floors.some((f) => f.rooms.length) && !confirm(t('Neu anfangen? Dein gezeichneter Grundriss wird ersetzt.'))) return;
		change((c) => (c.floors = startPlan(ha.areas, ha.registry, (id) => ha.get(id), t)));
		open = undefined;
		pick();
		shown = '';
	}
	/** Ohne Räume: leere Fläche oder ein eigenes Bild als Plan */
	function blank(image = false) {
		if (floors.some((f) => f.rooms.length || f.things.length || f.items?.length) && !confirm(t('Neu anfangen? Dein gezeichneter Grundriss wird ersetzt.'))) return;
		const f = newFloor(floors[0]?.name ?? t('Erdgeschoss'));
		change((c) => (c.floors = [f]));
		open = f.id;
		pick();
		tool = image ? 'image' : 'room';
		shown = '';
	}
	/** Wände eines anderen Stockwerks als Anfang */
	function takeShape(from: Floor) {
		edit((f) => (f.rooms = from.rooms.map((r) => ({ id: newId(), points: r.points.map((p) => [...p] as Point) }))));
		whole();
	}

	// ---------- Vorlage ----------
	const src = $derived(ha.url(floor?.image?.src));
	function setImage(value: Config) {
		const src = value.src as string | undefined;
		if (!src) return edit((f) => delete f.image);
		// Ohne Räume ist das Bild selbst der Plan, sonst die Vorlage zum Nachzeichnen
		edit((f) => (f.image = { ...{ x: 0, y: 0, w: Math.max(1000, boundsOf(f.rooms.flatMap((r) => r.points)).w), ...(f.rooms.length ? { fade: 45 } : { fade: 100, keep: true }) }, ...f.image, src }), 'image');
		const id = floor?.id;
		const probe = new Image();
		probe.onload = () => {
			if (floor?.id !== id || floor?.image?.src !== src) return;
			edit((f) => f.image && (f.image.ratio = Math.round((probe.naturalHeight / probe.naturalWidth) * 1000) / 1000), 'image');
			tool = 'image';
			whole();
		};
		probe.src = ha.url(src) ?? src;
	}

	// ---------- Felder ----------
	const ROOM: Field[] = [
		{ key: 'area', label: 'Raum in Home Assistant', hint: 'Licht, Temperatur und Geräte kommen aus diesem Bereich in Home Assistant.', type: 'area' },
		{ key: 'name', label: 'Name', type: 'text' },
		{ key: 'ground', label: 'Boden', type: 'select', options: [['', 'Einfach'], ['wood', 'Holz'], ['tiles', 'Fliesen'], ['stone', 'Pflaster'], ['grass', 'Rasen']] },
		{ key: 'color', label: 'Farbe', type: 'color' },
		{ key: 'lights', label: 'Nur diese Lampen', type: 'entities', domains: ['light'], advanced: true },
		{ key: 'temperature', label: 'Temperatur', hint: 'Leer: wird im Raum gesucht.', type: 'entity', domains: ['sensor'], class: 'temperature', advanced: true },
		{ key: 'humidity', label: 'Luftfeuchte', type: 'entity', domains: ['sensor'], class: 'humidity', advanced: true },
		{ key: 'action', label: 'Beim Tippen', type: 'action', advanced: true }
	];
	const OPENING: Field[] = [
		{ key: 'kind', label: 'Typ', type: 'select', options: Object.entries(OPENINGS).map(([k, o]) => [k, o.name]) },
		{ key: 'len', label: 'Breite', type: 'number', min: 40, max: 800, step: 10, unit: 'cm' },
		{ key: 'entity', label: 'Kontakt, Schloss oder Tor', hint: 'Zeigt, ob gerade offen ist.', type: 'entity', domains: ['binary_sensor', 'lock', 'cover'], when: (c) => c.kind !== 'gap' },
		{ key: 'cover', label: 'Rollo', type: 'entity', domains: ['cover'], when: (c) => c.kind === 'window' },
		{ key: 'flip', label: 'Angel auf der anderen Seite', type: 'toggle', when: (c) => c.kind === 'door' },
		{ key: 'swap', label: 'Geht zur anderen Seite auf', type: 'toggle', when: (c) => c.kind === 'door' }
	];
	const FIXED: Field = { key: 'fixed', label: 'Feststellen', hint: 'Lässt sich nicht mehr verschieben und bleibt stehen, auch wenn du den Raum bewegst oder löschst.', type: 'toggle' };
	const THING: Field[] = [
		{ key: 'entity', label: 'Gerät', type: 'entity' },
		{ key: 'show', label: 'Zeigen', type: 'select', options: [['', 'Automatisch'], ['icon', 'Symbol'], ['name', 'Symbol und Name'], ['both', 'Symbol und Wert'], ['all', 'Symbol, Name und Wert'], ['text', 'Nur der Wert'], ['label', 'Nur der Name'], ['picture', 'Bild']] },
		{ key: 'size', label: 'Größe', type: 'number', min: 30, max: 500, step: 10, start: 100, unit: '%' },
		{ key: 'glow', label: 'Lichtschein im Raum', type: 'toggle', on: true, when: (c) => domainOf(c.entity) === 'light' },
		{ key: 'name', label: 'Name', type: 'text', advanced: true },
		{ key: 'icon', label: 'Symbol', type: 'icon', advanced: true },
		{ key: 'color', label: 'Farbe, wenn an', type: 'color', advanced: true },
		{ key: 'reach', label: 'So weit reicht das Licht', hint: 'Leer: passend zum Raum.', type: 'number', min: 50, max: 1000, step: 10, unit: 'cm', when: (c) => domainOf(c.entity) === 'light' && c.glow !== false, advanced: true },
		{ key: 'action', label: 'Beim Tippen', type: 'action', advanced: true },
		FIXED
	];
	const BUTTON: Field[] = [
		{ key: 'action', label: 'Beim Tippen', type: 'action' },
		{ key: 'icon', label: 'Symbol', type: 'icon' },
		{ key: 'name', label: 'Name', type: 'text' },
		{ key: 'show', label: 'Zeigen', type: 'select', options: [['', 'Symbol'], ['name', 'Symbol und Name'], ['label', 'Nur der Name']] },
		{ key: 'size', label: 'Größe', type: 'number', min: 30, max: 500, step: 10, start: 100, unit: '%' },
		{ key: 'entity', label: 'Gerät', hint: 'Der Knopf leuchtet, wenn es an ist.', type: 'entity', advanced: true },
		FIXED
	];
	const [TURN, FADE, ITEM_COLOR]: Field[] = [
		{ key: 'a', label: 'Drehung', type: 'number', min: 0, max: 345, step: 15, start: 0, unit: '°' },
		{ key: 'fade', label: 'Deckkraft', type: 'number', min: 10, max: 100, step: 5, start: 100, unit: '%', advanced: true },
		{ key: 'color', label: 'Farbe', type: 'color' }
	];
	const DEVICE: Field[] = [
		{ key: 'entity', label: 'Gerät dazu', hint: 'Das Element leuchtet, wenn es an ist, und antippen bedient es.', type: 'entity' },
		{ key: 'onColor', label: 'Farbe, wenn an', type: 'color', when: (c) => Boolean(c.entity) }
	];
	const LAST: Field[] = [
		{ key: 'name', label: 'Name', type: 'text', advanced: true },
		{ key: 'action', label: 'Beim Tippen', type: 'action', advanced: true },
		FIXED
	];
	const ITEM: Record<Item['kind'], Field[]> = {
		furniture: [{ key: 'shape', label: 'Typ', type: 'select', options: GROUPS.flatMap((g) => Object.entries(SHAPES).filter(([, s]) => s.group === g).map(([k, s]): [string, string] => [k, s.name])) }, TURN, ITEM_COLOR, ...DEVICE, FADE, ...LAST],
		text: [
			{ key: 'text', label: 'Text', type: 'text' },
			{ key: 'entity', label: 'Wert von', hint: 'Steht hinter dem Text. Mit {wert} im Text bestimmst du die Stelle selbst.', type: 'entity' },
			{ key: 'h', label: 'Schriftgröße', type: 'number', min: 8, max: 200, step: 2, unit: 'cm' },
			TURN,
			ITEM_COLOR,
			{ key: 'onColor', label: 'Farbe, wenn an', type: 'color', when: (c) => Boolean(c.entity) },
			{ key: 'bold', label: 'Fett', type: 'toggle', on: true },
			{ key: 'back', label: 'Auf einem Schild', type: 'toggle' },
			FADE,
			...LAST
		],
		area: [
			{ key: 'shape', label: 'Form', type: 'select', options: [['', 'Rechteck'], ['round', 'Kreis']] },
			ITEM_COLOR,
			...DEVICE,
			{ key: 'text', label: 'Text', hint: 'Mit {wert} steht dort der Wert des Geräts.', type: 'text' },
			TURN,
			{ key: 'fade', label: 'Deckkraft', type: 'number', min: 0, max: 100, step: 5, start: 35, unit: '%' },
			{ key: 'line', label: 'Rand zeigen', type: 'toggle', on: true },
			{ key: 'r', label: 'Runde Ecken', type: 'number', min: 0, max: 200, step: 2, start: 0, unit: 'cm', when: (c) => c.shape !== 'round', advanced: true },
			...LAST
		],
		image: [
			{ key: 'src', label: 'Bild', hint: 'Am schönsten mit durchsichtigem Hintergrund, z. B. PNG oder WebP.', type: 'image' },
			TURN,
			{ key: 'entity', label: 'Gerät dazu', type: 'entity' },
			{ key: 'onSrc', label: 'Anderes Bild, wenn an', hint: 'z. B. derselbe Raum mit Licht', type: 'image', when: (c) => Boolean(c.entity) },
			{ ...FADE, advanced: false } as Field,
			...LAST
		]
	};
	const IMAGE: Field[] = [
		{ key: 'src', label: 'Eigenes Bild als Plan', hint: 'Grundriss, Foto oder Zeichnung hochladen. Leg Geräte und Elemente direkt darauf oder zeichne die Räume nach.', type: 'image' },
		{ key: 'turn', label: 'Bild drehen', type: 'select', options: [['', 'Nicht'], ['1', 'Nach rechts'], ['2', 'Auf den Kopf'], ['3', 'Nach links']], when: (c) => Boolean(c.src) },
		{ key: 'fade', label: 'Deckkraft', type: 'number', min: 10, max: 100, step: 5, start: 45, unit: '%', when: (c) => Boolean(c.src) },
		{ key: 'keep', label: 'Auch auf der Karte zeigen', type: 'toggle', when: (c) => Boolean(c.src) }
	];
	const size = $derived(room && boundsOf(room.points));
	/** Neues Maß: Die Wand rechts oder unten geht mit ihren Nachbarn mit, sonst wächst nur dieser Raum */
	function setSize(axis: 0 | 1, to: number) {
		if (!room || !size || !floor || to < LEAST) return;
		const [id, by, far] = [room.id, to - (axis ? size.h : size.w), axis ? size.y + size.h : size.x + size.w];
		const i = room.points.findIndex((p, k) => Math.abs(p[axis] - far) < 1 && Math.abs(room.points[(k + 1) % room.points.length][axis] - far) < 1);
		const shift = (f: Floor) => moveWall(f, id, i, axis ? 0 : by, axis ? by : 0);
		if (joined && i >= 0 && shift(JSON.parse(JSON.stringify(floor))).every((r) => valid(r.points))) edit((f) => void shift(f));
		else form((p) => resizeRoom(p, axis ? size.w : to, axis ? to : size.h));
	}

	function keys(e: KeyboardEvent) {
		const el = e.target as HTMLElement;
		const typing = el.matches?.('input, textarea, select, [contenteditable]');
		if (e.key === 'Escape') {
			if (el.closest?.('[popover]')) return;
			e.stopImmediatePropagation();
			if (typing) el.blur();
			else if (tool !== 'pick') use('pick');
			else if (chosen) pick();
			else onclose();
			return;
		}
		if (typing || !chosen || !floor || (el !== document.body && el.closest?.('.side'))) return;
		if (e.key === 'Delete' || e.key === 'Backspace') return (e.preventDefault(), remove());
		const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
		if (!by) return;
		e.preventDefault();
		const step = e.shiftKey ? 1 : GRID;
		const { kind, id } = chosen;
		edit((f) => {
			const [dx, dy] = [by[0] * step, by[1] * step];
			if (kind === 'room') return moveRoom(f, id, dx, dy);
			const x = (kind === 'thing' ? f.things : kind === 'item' ? (f.items ?? []) : f.openings).find((x) => x.id === id);
			if (!x) return;
			const to = kind !== 'opening' ? { x: x.x + dx, y: x.y + dy } : nearWall(f.rooms, [x.x + dx, x.y + dy], (x as Opening).len);
			if (to) Object.assign(x, { x: to.x, y: to.y, ...('a' in to && { a: to.a }) });
		}, `nudge-${id}`);
	}
	$effect(() => {
		// Vor allen anderen, sonst schließt Escape auch das Fenster dahinter
		addEventListener('keydown', keys, true);
		return () => removeEventListener('keydown', keys, true);
	});
	$effect(() => {
		if (!note) return;
		const timer = setTimeout(() => (note = ''), 3500);
		return () => clearTimeout(timer);
	});
	const lines = $derived.by(() => {
		const step = view.w > 3500 ? 500 : 100;
		const range = (from: number, long: number) => Array.from({ length: Math.ceil(long / step) + 1 }, (_, i) => (Math.floor(from / step) + i) * step);
		return { x: range(view.x, view.w), y: range(view.y, tall) };
	});
	const walls = $derived(floor ? wallsOf(floor.rooms, floor.openings) : []);
</script>

{#snippet size2(label: string, value: number, set: (v: number) => void)}
	<label class="grow"><small>{label}</small><span class="flex"><input class="field" type="number" inputmode="decimal" min="0.5" max="50" step="0.1" value={Math.round(value) / 100} onchange={(e) => Number(e.currentTarget.value) > 0 && set(Math.round(Number(e.currentTarget.value) * 100))} />m</span></label>
{/snippet}
{#snippet gate(o: Opening, look = '')}
	{const [a, b] = $derived(ends(o))}
	{#if o.kind === 'door'}{const [p, q] = $derived(leaf(o, 1))}<path class={['leaf', look]} d="M{p.join(' ')}L{q.join(' ')}" />{/if}
	<path class={['pane', o.kind, look]} d="M{a.join(' ')}L{b.join(' ')}" />
{/snippet}

<div class="studio" role="dialog" aria-modal="true" aria-label={t('Grundriss zeichnen')} {@attach (node) => { document.body.append(node); return () => node.remove(); }}>
	<header>
		<div class="flex tabs grow">
			{#each floors as f (f.id)}<button class={['chip', { on: f.id === floor?.id }]} aria-pressed={f.id === floor?.id} onclick={() => ((open = f.id), pick())}>{f.name}</button>{/each}
			<button class="chip" onclick={addFloor}><Icon name="mdi:plus" size={16} />{t('Stockwerk')}</button>
		</div>
		<div class="flex ends">
			<button class="round s" aria-label={t('Rückgängig')} title={t('Rückgängig')} disabled={!app.canUndo} onclick={app.undo}><Icon name="mdi:undo" /></button>
			<button class="round s" aria-label={t('Wiederholen')} title={t('Wiederholen')} disabled={!app.canRedo} onclick={app.redo}><Icon name="mdi:redo" /></button>
			<button class="btn primary" onclick={onclose}><Icon name="mdi:check" size={18} />{t('Fertig')}</button>
		</div>
	</header>
	<div class="main">
		<div class="desk" bind:clientWidth={width} bind:clientHeight={height}>
			{#if floor && width}
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<svg class={tool} bind:this={canvas} viewBox="{view.x} {view.y} {view.w} {tall}" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={cancel} onpointerleave={() => (ghost = undefined)} onwheel={(e) => (e.preventDefault(), zoom(e.deltaY > 0 ? 1.12 : 0.89, ...spot(e).px))}>
					<g class="grid" style:stroke-width={unit}>
						{#each lines.x as x (x)}<path d="M{x} {view.y}V{view.y + tall}" />{/each}
						{#each lines.y as y (y)}<path d="M{view.x} {y}H{view.x + view.w}" />{/each}
					</g>
					{#if src && floor.image}{const i = $derived(floor.image)}<image data-hit={tool === 'image' ? 'image' : undefined} href={src} x={i.x} y={i.y} width={i.w} height={i.w * (i.ratio ?? 1)} transform={imageTurn(i)} opacity={(i.fade ?? 45) / 100} preserveAspectRatio="none" />{/if}
					<g class={{ idle: tool === 'image' }}>
						{#each floor.rooms as r (r.id)}
							<path class={['room', { on: r.id === chosen?.id }]} data-hit="room:{r.id}" d={path(r.points)} style:fill={r.color && `color-mix(in srgb, ${r.color} 38%, transparent)`} style:stroke-width={1.5 * unit} />
						{/each}
						{#each floor.items ?? [] as x (x.id)}
							{const value = $derived(valueOf(x))}
							{const size = $derived(sizeAt(x, value))}
							<g transform="translate({x.x} {x.y}) rotate({x.a ?? 0})">
								<g class="piece"><Piece item={x} on={x.entity && isOn(ha.get(x.entity)) ? x.onColor || 'var(--accent)' : undefined} {value} /></g>
								<rect class={['hit', { still: x.fixed }]} data-hit="item:{x.id}" x={-size.w / 2} y={-size.h / 2} width={size.w} height={size.h} />
							</g>
						{/each}
						{#each floor.rooms as r (r.id)}
							{const [cx, cy] = $derived(middle(r.points, [...floor.things, ...(floor.items ?? []).filter((x) => x.kind === 'furniture' && SHAPES[x.shape ?? '']?.high)].filter((x) => inside([x.x, x.y], r.points)).map((x) => [x.x, x.y])))}
							<text x={cx} y={cy} style:font-size="{13 * unit}px">{nameOfRoom(r)}</text>
							<text class="dim" x={cx} y={cy + 15 * unit} style:font-size="{11 * unit}px">{number(areaOf(r.points))} m²</text>
						{/each}
						<g class="walls">{#each walls as w, i (i)}<path class={{ outer: w.outer }} d="M{w.a.join(' ')}L{w.b.join(' ')}" />{/each}</g>
						{#each floor.openings as o (o.id)}
							{const [a, b] = $derived(ends(o))}
							{@render gate(o, o.id === chosen?.id ? 'on' : '')}
							<path class="hit" data-hit="opening:{o.id}" d="M{a.join(' ')}L{b.join(' ')}" style:stroke-width={Math.max(30, 28 * unit)} />
						{/each}
						{#if ghost}{@render gate(ghost, 'ghost')}{/if}
						{#if room}
							{#each room.points as p, i (i)}
								{const q = $derived(room.points[(i + 1) % room.points.length])}
								{const long = $derived(Math.hypot(q[0] - p[0], q[1] - p[1]))}
								{const [mx, my] = $derived([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2])}
								{const [nx, ny] = $derived([-(q[1] - p[1]) / (long || 1), (q[0] - p[0]) / (long || 1)])}
								{const out = $derived(inside([mx + nx * 3, my + ny * 3], room.points) ? -1 : 1)}
								<path class={['edge', { on: edge === i }]} data-hit="edge::{i}" d="M{p.join(' ')}L{q.join(' ')}" style:stroke-width={16 * unit} />
								{#if long > 26 * unit}<circle class="knob" data-hit="edge::{i}" cx={mx} cy={my} r={5 * unit} style:stroke-width={2 * unit} />{/if}
								{#if long > 44 * unit}<text class="long" x={mx + nx * out * 28 * unit} y={my + ny * out * 17 * unit + 4 * unit} style:font-size="{12 * unit}px" style:stroke-width={4 * unit}>{meters(long, locale())}</text>{/if}
							{/each}
							{#each room.points as p, i (i)}<circle class="hit" data-hit="corner::{i}" cx={p[0]} cy={p[1]} r={17 * unit} /><circle class={['corner', { on: corner === i }]} cx={p[0]} cy={p[1]} r={7 * unit} style:stroke-width={2.5 * unit} />{/each}
						{/if}
						{#if draft}<path class="draft" d={path(rect(draft.x, draft.y, draft.w, draft.h))} style:stroke-width={2 * unit} /><text class="long" x={draft.x + draft.w / 2} y={draft.y + draft.h / 2} style:font-size="{14 * unit}px" style:stroke-width={4 * unit}>{meters(draft.w, locale())} × {meters(draft.h, locale())}</text>{/if}
						{#each floor.things as x (x.id)}
							{const wide = $derived((x.show === 'picture' ? 1.6 : 0.6) * dot * ((x.size ?? 100) / 100) * unit)}
							<rect class={['hit', { still: x.fixed }]} data-hit="thing:{x.id}" x={x.x - wide} y={x.y - (x.show === 'picture' ? wide * 0.6 : wide)} width={2 * wide} height={(x.show === 'picture' ? 1.2 : 2) * wide} />
						{/each}
						{#if item}
							{const size = $derived(sizeAt(item, valueOf(item)))}
							<g transform="translate({item.x} {item.y}) rotate({item.a ?? 0})">
								<rect class="around" x={-size.w / 2} y={-size.h / 2} width={size.w} height={size.h} style:stroke-width={1.5 * unit} style:stroke-dasharray="{6 * unit} {4 * unit}" />
								{#if !item.fixed}
									<path class="arm" d="M0 {-size.h / 2}v{-26 * unit}" style:stroke-width={1.5 * unit} />
									<circle class="hit" data-hit="spin" cx="0" cy={-size.h / 2 - 26 * unit} r={17 * unit} /><circle class="corner on" cx="0" cy={-size.h / 2 - 26 * unit} r={6.5 * unit} style:stroke-width={2 * unit} />
									{#each rect(-size.w / 2, -size.h / 2, size.w, size.h) as [x, y], i (i)}<circle class="hit" data-hit="size::{i}" cx={x} cy={y} r={15 * unit} /><circle class="corner" cx={x} cy={y} r={6 * unit} style:stroke-width={2 * unit} />{/each}
								{/if}
							</g>
						{/if}
					</g>
					{#if tool === 'image' && floor.image?.ratio}{const i = $derived(imageBox(floor.image))}<circle class="corner on" data-hit="grow" cx={i.x + i.w} cy={i.y + i.h} r={10 * unit} style:stroke-width={2.5 * unit} />{/if}
				</svg>
				<div class={['marks', { idle: tool === 'image' }]}>{#each floor.things as x (x.id)}<span style:left="{(x.x - view.x) / unit}px" style:top="{(x.y - view.y) / unit}px"><Mark thing={x} {dot} chosen={x.id === chosen?.id} /></span>{/each}</div>
				<div class="tools" role="toolbar" aria-label={t('Werkzeuge')}>
					{#each Object.entries(TOOLS) as [id, [name, icon]] (id)}<button class={{ on: tool === id }} aria-pressed={tool === id} onclick={() => use(id as Tool)}><Icon name={icon} size={20} /><span>{t(name)}</span></button>{/each}
				</div>
				<div class="zoom">
					<button class="round s" aria-label={t('Näher heran')} title={t('Näher heran')} onclick={() => zoom(0.8)}><Icon name="mdi:plus" /></button>
					<button class="round s" aria-label={t('Weiter weg')} title={t('Weiter weg')} onclick={() => zoom(1.25)}><Icon name="mdi:minus" /></button>
					<button class="round s" aria-label={t('Alles zeigen')} title={t('Alles zeigen')} onclick={whole}><Icon name="mdi:fit-to-page-outline" /></button>
				</div>
				<small class={['help', { quiet: tool === 'pick' && !note }]} role="status">{note || (tool === 'image' && !floor.image ? t('Lade dein Bild bei „Eigenes Bild als Plan“ hoch.') : t(TOOLS[tool][2]))}</small>
			{:else if !floor}
				<div class="empty"><Icon name="mdi:floor-plan" />{t('Fang mit deinen Räumen aus Home Assistant an, nimm ein eigenes Bild oder zeichne selbst.')}
					<button class="btn primary" onclick={restart}><Icon name="mdi:auto-fix" size={18} />{t('Aus meinen Räumen anfangen')}</button>
					<button class="btn" onclick={() => blank(true)}><Icon name="mdi:image-plus-outline" size={18} />{t('Mit einem Bild anfangen')}</button>
					<button class="btn" onclick={() => blank()}><Icon name="mdi:pencil-outline" size={18} />{t('Leer anfangen')}</button>
				</div>
			{/if}
		</div>
		{#if floor}
			<div class="side">
				{#if chosen && (room || opening || thing || item)}
					<div class="between">
						<h3 class="cut">{room ? nameOfRoom(room) : opening ? t(OPENINGS[opening.kind].name) : item ? nameOfItem(item) : thing!.name || nameOf(ha.get(thing!.entity), thing!.entity)}</h3>
						<span class="flex">
							{#if !opening}<button class="round s" aria-label={t('Kopieren')} title={t('Kopieren')} onclick={copy}><Icon name="mdi:content-copy" /></button>{/if}
							<button class="round s bad" aria-label={t('Löschen')} title={t('Löschen')} onclick={remove}><Icon name="mdi:trash-can-outline" /></button>
							<button class="round s" aria-label={t('Auswahl aufheben')} title={t('Auswahl aufheben')} onclick={() => pick()}><Icon name="mdi:close" /></button>
						</span>
					</div>
					{#if room && size}
						<div class="flex">{@render size2(t('Breite'), size.w, (w) => setSize(0, w))}{@render size2(t('Tiefe'), size.h, (h) => setSize(1, h))}</div>
						<div class="form">
							{#if corner >= 0 && room.points[corner]}
								<button class="btn" onclick={() => (form((p) => notch(p, corner)), (corner = -1))}><Icon name="mdi:vector-square-minus" size={18} />{t('Ecke ausschneiden')}</button>
								{#if room.points.length > 3}<button class="btn" onclick={() => (form((p) => dropCorner(p, corner)), (corner = -1))}><Icon name="mdi:vector-point-minus" size={18} />{t('Ecke entfernen')}</button>{/if}
							{:else if edge >= 0 && room.points[edge]}
								<button class="btn" onclick={() => (form((p) => addCorner(p, edge)), (corner = edge + 1), (edge = -1), (square = false))}><Icon name="mdi:vector-point-plus" size={18} />{t('Ecke einfügen')}</button>
							{:else}<small>{t('Zieh an Ecken und Wänden. Tippe eine Ecke an, um sie auszuschneiden, dann entsteht ein Raum über Eck.')}</small>{/if}
							<button class={['chip', { on: square }]} aria-pressed={square} onclick={() => (square = !square)}><Icon name="mdi:angle-right" size={16} />{t('Rechte Winkel behalten')}</button>
							<button class={['chip', { on: joined }]} aria-pressed={joined} onclick={() => (joined = !joined)}><Icon name="mdi:arrow-split-vertical" size={16} />{t('Nachbarräume mitziehen')}</button>
						</div>
						{#if lacking.length + panes.length}<button class="btn primary" onclick={fillRoom}><Icon name="mdi:auto-fix" size={18} />{t('Geräte des Raums dazulegen')} ({lacking.length + panes.length})</button>{/if}
					{/if}
					{#if item}
						{#if item.kind !== 'text'}<div class="flex">{@render size2(t('Breite'), item.w, (w) => sizeItem({ w }))}{@render size2(t('Tiefe'), item.h, (h) => sizeItem({ h }))}</div>{/if}
						<div class="form"><button class="chip" onclick={() => layer(true)}><Icon name="mdi:arrange-bring-to-front" size={16} />{t('Nach vorn')}</button><button class="chip" onclick={() => layer(false)}><Icon name="mdi:arrange-send-to-back" size={16} />{t('Nach hinten')}</button></div>
					{/if}
					{#key chosen.id}
						{#if item}<Fields fields={ITEM[item.kind]} config={item as unknown as Config} change={changeItem} />
						{:else if room}<Fields fields={ROOM} config={room as unknown as Config} change={(fn, key) => edit((f) => { const r = f.rooms.find((r) => r.id === chosen?.id); if (r) fn(r as unknown as Config); }, key && `room-${chosen?.id}-${key}`)} />
						{:else if opening}<Fields fields={OPENING} config={opening as unknown as Config} change={(fn, key) => edit((f) => { const o = f.openings.find((o) => o.id === chosen?.id); if (o) { fn(o as unknown as Config); const to = nearWall(f.rooms, [o.x, o.y], o.len); if (to) Object.assign(o, { x: to.x, y: to.y }); } }, key && `gate-${chosen?.id}-${key}`)} />
						{:else if thing}<Fields fields={thing.entity ? THING : BUTTON} config={thing as unknown as Config} change={(fn, key) => edit((f) => { const x = f.things.find((x) => x.id === chosen?.id); if (x) fn(x as unknown as Config); }, key && `thing-${chosen?.id}-${key}`)} />{/if}
					{/key}
				{:else if tool === 'thing'}
					<h3>{t('Gerät hinzufügen')}</h3>
					{#if all.length}<button class="btn" onclick={() => { const list = all; edit((f) => f.things.push(...list)); tool = 'pick'; }}><Icon name="mdi:auto-fix" size={18} />{t('Alle Geräte der Räume dazulegen')} ({all.length})</button>{/if}
					<Devices {placed} onadd={addThing} bind:kind={listed.kind} bind:query={listed.query} />
				{:else if tool === 'item'}
					<h3>{t('Element dazulegen')}</h3>
					<Palette onadd={addPiece} />
				{:else}
					<h3>{t('Stockwerk')}</h3>
					<input class="field" aria-label={t('Name')} value={floor.name} oninput={(e) => { const name = e.currentTarget.value; edit((f) => (f.name = name), 'name'); }} />
					{#if free.length}
						<div class="group"><b>{t('Noch nicht auf dem Plan')}</b><div class="chips">{#each free as a (a.area_id)}<button class="chip" onclick={() => addArea(a.area_id)}><Icon name="mdi:plus" size={15} />{a.name}</button>{/each}</div></div>
					{/if}
					{#if !floor.rooms.length}
						{#each floors.filter((f) => f !== floor && f.rooms.length) as f (f.id)}<button class="btn" onclick={() => takeShape(f)}><Icon name="mdi:content-copy" size={18} />{t('Wände von „{name}“ übernehmen', { name: f.name })}</button>{/each}
					{/if}
					<Fields fields={IMAGE} config={{ ...floor.image, turn: floor.image?.turn ? String(floor.image.turn) : undefined } as Config} change={(fn, key) => { const next = { ...floor.image } as Config; fn(next); if (next.src !== floor.image?.src) setImage(next); else if (Number(next.turn ?? 0) !== (floor.image?.turn ?? 0)) edit((f) => Object.assign(f.image!, imageAt(f.image!, imageBox(f.image!), Number(next.turn) || 0))); else edit((f) => (f.image = next as Floor['image']), key ?? 'image-look'); }} />
					{#if laid.length}
						<div class="group"><b>{t('Auf dem Plan')} ({laid.length})</b><div class="laid">{#each laid as x (x.id)}<button class="line" onclick={() => ((tool = 'pick'), pick(x.kind, x.id))}><Icon name={x.icon} size={18} /><span class="cut grow">{x.name}</span>{#if x.fixed}<Icon name="mdi:lock-outline" size={15} />{/if}</button>{/each}</div></div>
					{/if}
					<div class="group">
						<b>{t('Neu anfangen')}</b>
						<button class="btn" onclick={restart}><Icon name="mdi:auto-fix" size={18} />{t('Aus meinen Räumen')}</button>
						<button class="btn" onclick={() => blank(true)}><Icon name="mdi:image-plus-outline" size={18} />{t('Mit einem eigenen Bild')}</button>
						<button class="btn" onclick={() => blank()}><Icon name="mdi:pencil-outline" size={18} />{t('Mit leerer Fläche')}</button>
						<button class="btn bad" onclick={dropFloor}><Icon name="mdi:trash-can-outline" size={18} />{t('Stockwerk löschen')}</button>
					</div>
				{/if}
			</div>
		{/if}
	</div>
</div>

<style>
	.studio {
		position: fixed;
		inset: 0;
		z-index: 50;
		display: flex;
		flex-direction: column;
		background: linear-gradient(var(--sheet), var(--sheet)) var(--rail);
		color: var(--fg);
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: max(10px, env(safe-area-inset-top)) 14px 10px;
		border-bottom: 1px solid var(--line);
	}
	.tabs {
		min-width: 0;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.ends {
		flex: none;
	}
	.tabs .chip {
		flex: none;
	}
	.main {
		flex: 1;
		display: flex;
		min-height: 0;
	}
	.desk {
		position: relative;
		flex: 1;
		min-width: 0;
		overflow: hidden;
	}
	.side {
		flex: none;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 16px;
		width: 350px;
		padding: 16px;
		border-left: 1px solid var(--line);
		overflow-y: auto;
	}
	.side label {
		display: grid;
		gap: 4px;
		min-width: 0;
	}
	.side label .field {
		min-width: 0;
	}
	.form,
	.group {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.group {
		flex-direction: column;
		align-items: stretch;
	}
	.form small {
		flex-basis: 100%;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	svg:not(:global(.iconify)) {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
	}
	.room.pick,
	svg.room,
	svg.window,
	svg.door {
		cursor: crosshair;
	}
	.idle {
		pointer-events: none;
		opacity: 0.45;
	}
	.grid path {
		stroke: var(--fg);
		opacity: 0.09;
	}
	path.room {
		fill: color-mix(in srgb, var(--fg) 9%, transparent);
		stroke: transparent;
	}
	.pick path.room {
		cursor: move;
	}
	path.room.on {
		fill: color-mix(in srgb, var(--accent) 24%, transparent);
	}
	text {
		fill: var(--fg);
		font-family: var(--font);
		font-weight: 650;
		text-anchor: middle;
		pointer-events: none;
	}
	.dim {
		font-weight: 500;
		opacity: 0.7;
	}
	.long {
		paint-order: stroke;
		stroke: var(--sheet);
		stroke-linejoin: round;
	}
	.walls path {
		fill: none;
		stroke: color-mix(in srgb, var(--fg) 78%, transparent);
		stroke-width: 8;
		stroke-linecap: round;
		pointer-events: none;
	}
	.walls .outer {
		stroke-width: 14;
	}
	.pane {
		stroke: #6cb2f0;
		stroke-width: 10;
		pointer-events: none;
	}
	.pane.door,
	.pane.gap {
		stroke: color-mix(in srgb, var(--fg) 35%, transparent);
		stroke-width: 4;
		stroke-dasharray: 9 9;
	}
	.pane.gate {
		stroke: var(--dim);
		stroke-dasharray: 22 5;
	}
	.leaf {
		stroke: color-mix(in srgb, var(--fg) 78%, transparent);
		stroke-width: 7;
		stroke-linecap: round;
		pointer-events: none;
	}
	.pane.on,
	.leaf.on,
	.ghost {
		stroke: var(--accent);
	}
	.ghost {
		opacity: 0.6;
	}
	.hit {
		fill: transparent;
		stroke: transparent;
		pointer-events: all;
	}
	.piece {
		pointer-events: none;
	}
	.around,
	.arm {
		fill: none;
		stroke: var(--accent);
		pointer-events: none;
	}
	.laid {
		display: grid;
		max-height: 230px;
		overflow-y: auto;
	}
	.item .hit,
	.thing .hit {
		cursor: grab;
	}
	svg .hit.still {
		cursor: pointer;
	}
	.pick .hit {
		cursor: grab;
	}
	.edge {
		stroke: transparent;
		pointer-events: stroke;
		cursor: move;
	}
	.edge.on {
		stroke: color-mix(in srgb, var(--accent) 50%, transparent);
	}
	.knob {
		fill: var(--sheet);
		stroke: var(--accent);
		cursor: move;
	}
	.corner {
		fill: var(--sheet);
		stroke: var(--accent);
		pointer-events: none;
	}
	.corner.on {
		fill: var(--accent);
	}
	.corner[data-hit] {
		pointer-events: all;
		cursor: nwse-resize;
	}
	.draft {
		fill: color-mix(in srgb, var(--accent) 22%, transparent);
		stroke: var(--accent);
	}
	.marks {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}
	.marks > span {
		position: absolute;
		translate: -50% -50%;
	}
	.tools {
		position: absolute;
		top: 12px;
		left: 50%;
		translate: -50% 0;
		display: flex;
		gap: 4px;
		max-width: calc(100% - 16px);
		padding: 5px;
		border-radius: 18px;
		background: var(--rail);
		box-shadow: 0 4px 18px #0004;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.tools button {
		display: grid;
		justify-items: center;
		gap: 2px;
		min-width: 62px;
		padding: 6px 8px;
		border-radius: 14px;
		font-size: 11px;
		font-weight: 650;
	}
	.tools .on {
		background: var(--accent);
		color: var(--on-accent);
	}
	.zoom {
		position: absolute;
		right: 12px;
		bottom: 12px;
		display: grid;
		gap: 7px;
	}
	.zoom .round {
		background: var(--rail);
	}
	.help {
		position: absolute;
		left: 12px;
		bottom: 12px;
		max-width: min(420px, calc(100% - 80px));
		padding: 7px 12px;
		border-radius: 13px;
		background: var(--rail);
		pointer-events: none;
	}
	.empty {
		position: absolute;
		inset: 0;
		place-content: center;
	}
	@media (max-width: 820px) {
		.main {
			flex-direction: column;
		}
		.desk {
			flex: 1 1 54%;
		}
		.side {
			flex: 1 1 46%;
			width: auto;
			border-left: 0;
			border-top: 1px solid var(--line);
		}
		.zoom {
			grid-auto-flow: column;
		}
		.quiet {
			display: none;
		}
		.help {
			max-width: calc(100% - 150px);
			font-size: 11.5px;
		}
		.tools button {
			min-width: 54px;
			padding: 5px 6px;
		}
	}
</style>
