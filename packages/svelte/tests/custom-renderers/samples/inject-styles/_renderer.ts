import { create_test_renderer, type ObjNode } from '../../renderer';

export const injected: Array<{
	hash: string;
	code: string;
	node: ObjNode;
	root: ObjNode;
}> = [];

const renderer = create_test_renderer({ cross: true });

renderer.injectStyles = (styles, node) => {
	let root = node;
	let parent = renderer.getParent(root as any);
	while (parent !== null) {
		root = parent;
		parent = renderer.getParent(root as any);
	}
	injected.push({
		hash: styles.hash,
		code: styles.code,
		node,
		root
	});
};

export default renderer;
