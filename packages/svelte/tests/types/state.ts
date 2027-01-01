import type { ClassValue } from 'svelte/elements';

// Regression tests for #17117: recursive array types should not trigger TS2589
const cls = $state.raw<ClassValue[]>([]);
const cls_snap: ReturnType<typeof $state.snapshot<ClassValue[]>> =
	$state.snapshot<ClassValue[]>(cls);

type Recursive = Recursive[];
type Container = { class: Recursive };
const recursive_snap: ReturnType<typeof $state.snapshot<Container>> = $state.snapshot(
	{} as Container
);

type ReadonlyRecursive = readonly ReadonlyRecursive[];
type ReadonlyContainer = { class: ReadonlyRecursive };
const readonly_recursive_snap: ReturnType<typeof $state.snapshot<ReadonlyContainer>> =
	$state.snapshot({} as ReadonlyContainer);

// Mutable and readonly array preservation
type SnapshotArray = ReturnType<typeof $state.snapshot<string[]>>;
const arr_ok: SnapshotArray = ['a'];
arr_ok.push('b');

type SnapshotReadonlyArray = ReturnType<typeof $state.snapshot<readonly string[]>>;
const readonly_arr_ok: SnapshotReadonlyArray = ['a'];
// @ts-expect-error readonly array should stay readonly
readonly_arr_ok.push('b');

// Fixed-length tuple preservation (mutable and readonly)
type SnapshotTuple = ReturnType<typeof $state.snapshot<[number, string]>>;
const tuple_ok: SnapshotTuple = [1, 'a'];
tuple_ok[0] === 1;
tuple_ok[1] === 'a';
// @ts-expect-error tuple element type should be preserved
const tuple_wrong: SnapshotTuple = [1, 2];
// @ts-expect-error tuple length should be preserved
const tuple_wrong_length: SnapshotTuple = [1, 'a', 'b'];

type SnapshotReadonlyTuple = ReturnType<typeof $state.snapshot<readonly [number, string]>>;
const readonly_tuple_ok: SnapshotReadonlyTuple = [1, 'a'];
readonly_tuple_ok[0] === 1;
readonly_tuple_ok[1] === 'a';
// @ts-expect-error readonly tuple should stay readonly
readonly_tuple_ok[0] = 2;
// @ts-expect-error readonly tuple element type should be preserved
const readonly_tuple_wrong: SnapshotReadonlyTuple = [1, 2];

// Variadic tuple preservation (mutable and readonly)
type SnapshotVariadicLeading = ReturnType<typeof $state.snapshot<[string, ...number[]]>>;
const variadic_leading_ok: SnapshotVariadicLeading = ['a', 1, 2];
// @ts-expect-error leading tuple element type should be preserved
const variadic_leading_wrong: SnapshotVariadicLeading = [1, 2];

type SnapshotVariadicTrailing = ReturnType<typeof $state.snapshot<[...string[], number]>>;
const variadic_trailing_ok: SnapshotVariadicTrailing = ['a', 'b', 1];
// @ts-expect-error trailing tuple element type should be preserved
const variadic_trailing_wrong: SnapshotVariadicTrailing = ['a', 'b'];

type SnapshotReadonlyVariadic = ReturnType<typeof $state.snapshot<readonly [string, ...number[]]>>;
const readonly_variadic_ok: SnapshotReadonlyVariadic = ['a', 1];
// @ts-expect-error readonly variadic tuple should stay readonly
readonly_variadic_ok.push(2);
// @ts-expect-error readonly variadic tuple element type should be preserved
const readonly_variadic_wrong: SnapshotReadonlyVariadic = [1, 2];

interface Uncloneable {
	promise: Promise<string>;
	fn: (x: number) => string;
	ctor: new () => object;
	symbol: symbol;
	element: HTMLInputElement;
}
const uncloneable_snap: Uncloneable = $state.snapshot({} as Uncloneable);

const promise_with_to_json = Object.assign(Promise.resolve(42), { toJSON: () => 'pending' });
const to_json_snap: string = $state.snapshot(promise_with_to_json);

const deep_derived_by = $derived.deep.by(() => {
	return { count: 1, nested: ['value'] };
});
deep_derived_by.count = 2;
deep_derived_by.nested.push('another value');
// @ts-expect-error return type should be preserved
deep_derived_by.count = 'not a number';
