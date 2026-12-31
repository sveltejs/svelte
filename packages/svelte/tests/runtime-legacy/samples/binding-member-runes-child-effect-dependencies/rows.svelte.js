export const rows = $state([]);
export const texts = $state({});

export function reset() {
	rows[0] = { en: { text: '' }, fr: { text: '' } };
	texts.en = [''];
	texts.fr = [''];
}
