<script lang="ts">
	import { flushSync, mount, tick, unmount } from 'svelte';
	import Binding from './Binding.svelte';

	export async function run(assert: typeof import('../../assert'), target: HTMLElement) {
		const [form] = target.querySelectorAll('form');
		const [named_add, named_root, named_remove] = target.querySelectorAll('input');
		assert.equal(form.addEventListener, named_add);
		assert.equal(form.getRootNode, named_root);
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

		// Remount on the form itself, then inside and beside a form in a shadow tree.
		const [host] = target.querySelectorAll('div');
		const shadow = host.attachShadow({ mode: 'open' });
		shadow.innerHTML = '<form id="f"><div></div></form><div></div>';
		const [inside, beside] = shadow.querySelectorAll('div');

		for (const container of [form, inside, beside]) {
			const remounted = mount(Binding, { target: container });
			flushSync();
			const [input] = container.querySelectorAll<HTMLInputElement>('input:not([name])');
			const [output] = container.querySelectorAll('output');
			if (container === beside) input.setAttribute('form', 'f');
			input.value = 'remounted';
			input.dispatchEvent(new Event('input', { bubbles: true }));
			await tick();
			assert.equal(output.textContent, 'remounted');
			input.form!.reset();
			await tick();
			assert.equal(input.value, 'initial');
			assert.equal(output.textContent, 'initial');
			if (container !== form) container.remove();
			await unmount(remounted);
		}
	}
</script>

<form id="shadowed-listener-target">
	<input name="addEventListener" />
	<input name="getRootNode" />
</form>
<input name="removeEventListener" form="shadowed-listener-target" />
<div></div>
