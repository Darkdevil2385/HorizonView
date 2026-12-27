/** Zuletzt mit Ja beantwortet. Der Tippschutz fragt dann nicht gleich noch einmal. */
export const said = { at: 0 };
export function sure(text: string): boolean {
	const yes = confirm(text);
	if (yes) said.at = Date.now();
	return yes;
}
