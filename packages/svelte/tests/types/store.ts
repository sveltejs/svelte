import { derived, get, readable, writable } from 'svelte/store';

const empty = writable<string>();
// @ts-expect-error an empty store starts with undefined
get(empty).toUpperCase();
empty.update((value) => value?.toUpperCase() ?? '');
empty.set('ready');
// @ts-expect-error the explicit type is still enforced
empty.set(42);

readable<string>().subscribe((value) => {
	// @ts-expect-error the first value is undefined
	value.toUpperCase();
	value?.toUpperCase();
});

get(writable('ready')).toUpperCase();
get(readable('ready')).toUpperCase();

const a = writable(false);
derived(a, (aVal) => {
	// @ts-expect-error
	aVal === '';
	return aVal === true;
});
derived([a], ([aVal]) => {
	// @ts-expect-error
	aVal === '';
	return aVal === true;
});

derived(
	a,
	(value, set) => {
		set('works');
		// @ts-expect-error
		set(true);

		value === true;
		// @ts-expect-error
		value === '';
	},
	''
);
