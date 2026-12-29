// @vitest-environment jsdom

// This needs its own file, because importing any DOM component runs `init_operations`

import { mount, unmount } from 'svelte';
import { assert, test } from 'vitest';
import * as operations from '../../src/internal/client/dom/operations.js';

test('mounts into and unmounts from the DOM without `init_operations`', async () => {
	const target = document.createElement('main');
	const span = document.createElement('span');

	const component = mount((anchor: Comment) => operations.insert_before(anchor, span), { target });
	assert.equal(target.innerHTML, '<span></span>');

	operations.remove_node(span);
	await unmount(component);
	assert.equal(target.childNodes.length, 0);

	assert.isUndefined(operations.$window, '`init_operations` should not have run');
});
