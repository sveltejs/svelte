import { test } from '../../test';

export default test({
	server_props: { visible: false },
	props: { visible: true },
	expect_hydration_error: true,

	snapshot(target) {
		const head = target.ownerDocument.head;
		let stylesheet = head.querySelector('link[rel="stylesheet"]');

		if (!stylesheet) {
			const closing_marker = [...head.childNodes].find((node) => node.nodeValue === ']');
			closing_marker?.remove();

			const link = target.ownerDocument.createElement('link');
			link.rel = 'stylesheet';
			link.href = '/styles.css';
			head.append(link);
			stylesheet = link;
		}

		return { stylesheet };
	}
});
