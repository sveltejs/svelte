<script lang="ts">
	import { flushSync, mount, tick, unmount } from 'svelte';
	import Binding from './Binding.svelte';

	export async function run(assert: typeof import('../../assert'), target: HTMLElement) {
		const [form] = target.querySelectorAll('form');
		const [named_add, named_remove] = target.querySelectorAll('input');
		assert.equal(form.addEventListener, named_add);
		assert.equal(form.removeEventListener, named_remove);

		// No application event handlers: bindings alone must safely register reset.
		const first = mount(Binding, { target: form });
		const second = mount(Binding, { target: form });
		flushSync();
		const inputs = form.querySelectorAll<HTMLInputElement>('input:not([name])');
		const outputs = form.querySelectorAll('output');

		for (const input of inputs) {
			input.value = 'edited';
			input.dispatchEvent(new Event('input', { bubbles: true }));
		}
		await tick();
		for (const output of outputs) assert.equal(output.textContent, 'edited');

		form.reset();
		await tick();
		for (const output of outputs) assert.equal(output.textContent, 'initial');

		// Removing one mount must leave the shared reset listener working.
		await unmount(first);
		inputs[1].value = 'edited again';
		inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
		await tick();
		assert.equal(outputs[1].textContent, 'edited again');
		form.reset();
		await tick();
		assert.equal(outputs[1].textContent, 'initial');
		await unmount(second);

		// Register an ordinary delegated event only after the binding-only check.
		const { default: Delegated } = await import('./Delegated.svelte');
		const third = mount(Delegated, { target: form });
		const fourth = mount(Delegated, { target: form });
		flushSync();
		const buttons = form.querySelectorAll('button');
		flushSync(() => buttons[0].click());
		assert.equal(buttons[0].textContent, '1');
		await unmount(third);
		flushSync(() => buttons[1].click());
		assert.equal(buttons[1].textContent, '1');
		await unmount(fourth);

		// Both listener types can be installed again after the last root is removed.
		const remounted = mount(Binding, { target: form });
		flushSync();
		const [input] = form.querySelectorAll<HTMLInputElement>('input:not([name])');
		const [output] = form.querySelectorAll('output');
		input.value = 'remounted';
		input.dispatchEvent(new Event('input', { bubbles: true }));
		await tick();
		assert.equal(output.textContent, 'remounted');
		form.reset();
		await tick();
		assert.equal(output.textContent, 'initial');
		await unmount(remounted);
	}
</script>

<form id="shadowed-listener-target">
	<input name="addEventListener" />
</form>
<input name="removeEventListener" form="shadowed-listener-target" />
