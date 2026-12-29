const no_compiler_imports = {
	meta: { type: 'problem' },
	create(context) {
		return {
			Program: () => {
				const text = context.sourceCode.getText();
				const idx = Math.max(text.indexOf('../compiler/'), text.indexOf('#compiler'));
				if (idx !== -1) {
					context.report({
						loc: {
							start: context.sourceCode.getLocFromIndex(idx),
							end: context.sourceCode.getLocFromIndex(idx + 12)
						},
						message:
							'References to compiler code are forbidden in runtime code (both for type and value imports)'
					});
				}
			}
		};
	}
};

// replaces the `no-restricted-syntax` selector, which oxlint doesn't support
const no_empty_create_text = {
	meta: { type: 'problem' },
	create(context) {
		return {
			CallExpression(node) {
				if (node.callee.type !== 'Identifier' || node.callee.name !== 'create_text') return;
				if (node.arguments.length === 0 || node.arguments[0].value === '') {
					context.report({
						node,
						message:
							'Use `create_anchor()` to mark a position, or `create_hydration_text()` for an empty text node while hydrating'
					});
				}
			}
		};
	}
};

export default {
	meta: { name: 'custom' },
	rules: { no_compiler_imports, no_empty_create_text }
};
