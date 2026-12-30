<script lang="ts">
	import { SvelteDate } from 'svelte/reactivity';

	const date = new SvelteDate(0);
	const promise = Promise.resolve(date);
	const keyable = {
		[Symbol.toPrimitive]() {
			return `k${date.getTime()}`;
		}
	};
	const key_promise = Promise.resolve(keyable);

	const proto0 = {};
	const proto100 = {};
	function Base() {}
	const base_promise = Promise.resolve(
		new Proxy(Base, {
			get(target, prop, receiver) {
				if (prop === 'prototype') return date.getTime() === 0 ? proto0 : proto100;
				return Reflect.get(target, prop, receiver);
			}
		})
	);

	let total = 0;

	const diff = $derived((await Promise.resolve(1000)) - Number(date));
	const subtracted = $derived((await Promise.resolve(1000)) - (date as unknown as number));
	const unary = $derived(+(await promise));
	const compared = $derived((await promise) > (50 as unknown as SvelteDate));
	const computed_key = $derived({ [await key_promise as unknown as string]: 1 });
	const computed_key_after = $derived({
		a: await Promise.resolve(1),
		[keyable as unknown as string]: 2
	});
	const compound = $derived(((total = 1000), (total -= (await promise) as unknown as number)));
	const Sub = $derived(class extends (await base_promise) {});
	const MethodClass = $derived(
		class {
			[await key_promise as unknown as string]() {}
		}
	);
	const StaticClass = $derived(
		class {
			static time = date.getTime();
			[await 0]() {}
		}
	);
</script>

<button onclick={() => date.setTime(100)}>change</button>
<output>
	{diff}
	{subtracted}
	{unary}
	{compared}
	{Object.keys(computed_key)[0]}
	{Object.keys(computed_key_after)[1]}
	{compound}
	{Object.getPrototypeOf(Sub.prototype) === proto100}
	{Object.getOwnPropertyNames(MethodClass.prototype).find((k) => k !== 'constructor')}
	{StaticClass.time}
</output>
