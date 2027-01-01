import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, raf, logs }) {
		const [
			more,
			hide,
			show,
			resolve,
			keep2,
			hide2,
			resolve2,
			keep3,
			hide3,
			more3,
			resolve3,
			keep4,
			hide4,
			more4,
			resolve4,
			more4b,
			keep5,
			hide5,
			more5,
			resolve5,
			more5b,
			more6,
			hide6,
			show6,
			resolve6,
			more6b
		] = target.querySelectorAll('button');
		const deselected = /** @type {HTMLElement} */ (target.querySelector('output.deselected'));
		const reversed = /** @type {HTMLElement} */ (target.querySelector('output.reversed'));
		const reversed_stale = /** @type {HTMLElement} */ (
			target.querySelector('output.reversed-stale')
		);
		const nested_if = /** @type {HTMLElement} */ (target.querySelector('output.nested-if'));
		const nested_each = /** @type {HTMLElement} */ (target.querySelector('output.nested-each'));
		const reversed_before_resolve = /** @type {HTMLElement} */ (
			target.querySelector('output.reversed-before-resolve')
		);
		const first_b1 = deselected.querySelector('b');
		const first_b2 = reversed.querySelector('b');
		const first_b3 = reversed_stale.querySelector('b');
		const first_b6 = reversed_before_resolve.querySelector('b');

		// 1. Overlapping batches: More queues an each commit, Hide starts outro, Resolve commits before fade ends
		more.click();
		await tick();

		hide.click();
		await tick();
		raf.tick(100);

		resolve.click();
		await tick();

		assert.htmlEqual(target.querySelector('p.res1')?.innerHTML ?? '', 'done');
		assert.htmlEqual(
			deselected.innerHTML,
			'<span class="keyed"><b>a</b></span><span class="unkeyed"><i>a</i></span><span class="fallback"><em>x</em></span>'
		);
		assert.deepEqual(logs, []);

		// Reversing the outro with the same item reference still reruns the discarded each blocks
		show.click();
		await tick();
		raf.tick(5000);

		assert.equal(deselected.querySelector('b'), first_b1);
		assert.htmlEqual(
			deselected.innerHTML,
			'<span class="keyed"><b>a</b><b>b</b></span><span class="unkeyed"><i>a</i><i>b</i></span><span class="fallback"><u>!</u></span>'
		);
		assert.deepEqual(logs, ['empty']);

		// 2. Committing batch reverses the outro itself while the each block inputs are unchanged
		keep2.click();
		await tick();

		hide2.click();
		await tick();
		raf.tick(100);

		resolve2.click();
		await tick();
		raf.tick(5000);

		assert.htmlEqual(target.querySelector('p.res2')?.innerHTML ?? '', 'done2');
		assert.equal(reversed.querySelector('b'), first_b2);
		assert.htmlEqual(reversed.innerHTML, '<b>a</b><b>b</b>');

		// 3. Committing batch reverses the outro itself after each inputs changed while inert
		keep3.click();
		await tick();

		hide3.click();
		await tick();
		raf.tick(100);

		more3.click();
		await tick();

		resolve3.click();
		await tick();
		raf.tick(5000);

		assert.htmlEqual(target.querySelector('p.res3')?.innerHTML ?? '', 'done3');
		assert.equal(reversed_stale.querySelector('b'), first_b3);
		assert.htmlEqual(reversed_stale.innerHTML, '<b>a</b><b>b</b><b>c</b>');

		// 4. Each inside a newly created offscreen nested {#if} branch within an outroing ancestor
		keep4.click();
		await tick();

		hide4.click();
		await tick();
		raf.tick(100);

		more4.click();
		await tick();

		resolve4.click();
		await tick();
		raf.tick(5000);

		assert.htmlEqual(target.querySelector('p.res4')?.innerHTML ?? '', 'done4');
		assert.htmlEqual(nested_if.innerHTML, '<b>a</b><b>b</b><b>c</b>');

		// Follow-up update proves the effect was not left stuck DIRTY
		more4b.click();
		await tick();
		assert.htmlEqual(nested_if.innerHTML, '<b>a</b><b>b</b><b>c</b><b>d</b>');

		// 5. Each inside a newly created offscreen nested {#each} item within an outroing ancestor
		keep5.click();
		await tick();

		hide5.click();
		await tick();
		raf.tick(100);

		more5.click();
		await tick();

		resolve5.click();
		await tick();
		raf.tick(5000);

		assert.htmlEqual(target.querySelector('p.res5')?.innerHTML ?? '', 'done5');
		assert.htmlEqual(
			nested_each.innerHTML,
			'<span data-group="1"><b>a</b><b>b</b><b>c</b></span><span data-group="2"><b>a</b><b>b</b><b>c</b></span>'
		);

		// Follow-up update proves the inner each effect inside the new offscreen item still updates
		more5b.click();
		await tick();
		assert.htmlEqual(
			nested_each.innerHTML,
			'<span data-group="1"><b>a</b><b>b</b><b>c</b><b>d</b></span><span data-group="2"><b>a</b><b>b</b><b>c</b><b>d</b></span>'
		);

		// 6. Outro reversed in a separate batch before Resolve (More -> Hide -> Show -> Resolve)
		more6.click();
		await tick();

		hide6.click();
		await tick();
		raf.tick(100);

		show6.click();
		await tick();
		raf.tick(100);

		resolve6.click();
		await tick();
		raf.tick(5000);

		assert.htmlEqual(target.querySelector('p.res6')?.innerHTML ?? '', 'done6');
		assert.equal(reversed_before_resolve.querySelector('b'), first_b6);
		assert.htmlEqual(reversed_before_resolve.innerHTML, '<b>a</b><b>b</b>');

		more6b.click();
		await tick();
		assert.htmlEqual(reversed_before_resolve.innerHTML, '<b>a</b><b>b</b><b>c</b>');
	}
});
