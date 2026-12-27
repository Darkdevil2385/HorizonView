import 'svelte/elements';
import type { DndEvent } from 'svelte-dnd-action';
import type { Card } from './lib/types';

declare module 'svelte/elements' {
	interface HTMLAttributes<T> {
		onconsider?: (event: CustomEvent<DndEvent<Card>>) => void;
		onfinalize?: (event: CustomEvent<DndEvent<Card>>) => void;
	}
}
