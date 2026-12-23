import { test } from '../../test';

export default test({
	html: '<p><div>nested</div></p> <ul><li>one</li> <li>two</li></ul> <input><span>label</span></input>',
	test({ assert, target }) {
		const [p, , input] = target.children.filter(
			(/** @type {any} */ node) => node.type === 'element'
		);

		assert.equal(p.children[0].name, 'div');
		assert.equal(input.children[0].name, 'span');
	}
});
