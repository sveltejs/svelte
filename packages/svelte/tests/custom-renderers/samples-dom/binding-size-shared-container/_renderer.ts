import { create_test_renderer } from '../../renderer.js';
import { shared_connection } from '../../renderer-shared-order.js';

const host = create_test_renderer({ cross: false });
export const container = document.createElement('section');

// `a` is prepended after `b` has been rendered
host.host = shared_connection(container, 'ba', (key) => {
	const node = host.createElement('crossing');
	host.setAttribute(node, 'data-key', key);
	return node;
});

export default host;
