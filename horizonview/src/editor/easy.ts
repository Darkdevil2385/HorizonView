import { app } from '$lib/app.svelte';

/**
 * Was „Einfach“ von einer Karte zeigt. Alles andere steht dann unter „Weitere Einstellungen“, nichts geht verloren.
 * Karten, die hier fehlen, haben ohnehin nur wenige Felder.
 */
export const EASY: Record<string, string[]> = {
	adguard: ['view', 'hours', 'switch'],
	air: ['title', 'only', 'view', 'show', 'empty'],
	alarm: ['entity', 'title', 'sensors', 'keys'],
	appliance: ['name', 'state', 'end', 'image'],
	chores: ['kids', 'tasks', 'rewards', 'title'],
	climate: ['entity', 'name', 'view', 'trend'],
	clock: ['look', 'show', 'alarm', 'size', 'seconds', 'zones'],
	device: ['entity', 'name', 'icon', 'view', 'curve'],
	countdown: ['title', 'days', 'feasts', 'calendars', 'view'],
	covers: ['covers', 'title', 'view', 'stops'],
	split: ['title', 'span', 'devices', 'rooms', 'max'],
	costs: ['title', 'devices', 'price', 'view', 'span', 'max'],
	energy: ['view', 'solar', 'gridIn', 'home', 'battery', 'soc'],
	gauge: ['entity', 'name', 'view', 'min', 'max', 'items'],
	garden: ['title', 'mower', 'show', 'water', 'soil'],
	heating: ['title', 'parts', 'change'],
	graph: ['entities', 'title', 'view', 'hours'],
	guest: ['what', 'text', 'ssid', 'password', 'image', 'view'],
	floorplan: ['title', 'view', 'tap', 'tone', 'temps', 'info'],
	house: ['title', 'view', 'image', 'parts', 'rooms', 'garage'],
	logbook: ['entities', 'title', 'view', 'hours'],
	maintenance: ['title', 'show', 'todo', 'empty'],
	meals: ['title', 'slots', 'view', 'days', 'todo'],
	media: ['sources', 'idle'],
	notes: ['title', 'board', 'look', 'font', 'size'],
	picture: ['image', 'entity', 'title'],
	presence: ['persons', 'title', 'view', 'show'],
	price: ['source', 'entity', 'view'],
	room: ['area', 'name', 'view', 'image', 'info', 'quick'],
	routine: ['title', 'kids', 'steps', 'until', 'days', 'view'],
	scenes: ['title', 'view', 'items'],
	stack: ['nav', 'every'],
	status: ['show', 'values', 'look', 'align'],
	text: ['title', 'text', 'size'],
	timeline: ['entities', 'title', 'view', 'hours', 'days', 'info'],
	timer: ['title', 'presets', 'view', 'sound', 'notify'],
	timetable: ['kids', 'hours', 'view', 'bring', 'free'],
	todo: ['entity', 'title', 'view', 'quick', 'done'],
	usage: ['title', 'meters', 'view', 'span', 'compare'],
	vacuum: ['entity', 'name', 'view', 'showMap', 'showRooms'],
	vehicle: ['name', 'image', 'profile'],
	wallbox: ['name', 'image', 'modes', 'parts'],
	week: ['entities', 'title', 'view', 'switch'],
	weather: ['entity', 'free', 'forecast', 'sky', 'clock', 'blocks']
};
export const EASY_DESIGN = ['kind', 'color', 'text', 'size'];
export const EASY_GLOW = ['glow', 'color'];
export const EASY_VISIBLE = ['visible', 'match'];
export const EASY_WHEN = ['parts', 'days', 'who'];
export const EASY_LOOK = ['mode', 'darkFrom', 'darkTo', 'accent'];
export const EASY_SCREEN = ['scale', 'screen', 'effects'];
export const EASY_HEAD = ['show', 'timer'];
export const EASY_HELLO = ['greeting', 'weather', 'climate'];
export const EASY_MENU = ['navPick', 'nav', 'navLabels', 'navExtra'];
export const EASY_PANEL = ['home', 'homeView', 'dim', 'popups'];
export const EASY_SAVER = ['saver', 'saverTry', 'light', 'fx', 'photos', 'saverShow'];
export const EASY_GUARD = ['on', 'ask', 'code', 'pin', 'lock', 'lockButton', 'dashboards'];
export const EASY_ANNOUNCE = ['on', 'sound', 'voice', 'phrases'];
export const EASY_ASSIST = ['on', 'pipeline', 'form', 'image', 'fly', 'palette', 'ear', 'phrases'];
export const EASY_CARDS = ['kind', 'color', 'alpha'];

/** `undefined`: alles zeigen wie gewohnt */
export const easyKeys = (keys: string[] | undefined) => (app.settings.easy ? keys : undefined);
