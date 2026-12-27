/** Wert einer Größe aus dem Stylesheet in Pixeln, auch wenn sie dort ausgerechnet wird */
let probe: HTMLElement | undefined;
export function cssPx(name: string): number {
	probe ??= Object.assign(document.createElement('i'), { style: 'position:absolute;visibility:hidden;height:0' });
	if (!probe.isConnected) document.body.append(probe);
	probe.style.width = `var(${name})`;
	return probe.offsetWidth;
}
