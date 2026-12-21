/** @import { AST } from '#compiler' */
/** @import { ComponentContext as ClientContext } from '../client/types.js' */
/** @import { ComponentContext as ServerContext } from '../server/types.js' */
/** @import * as ESTree from 'estree' */
/** @import { Context } from 'zimmerframe' */
/** @import { ComponentAnalysis } from '../../types' */
import { walk } from 'zimmerframe';
import * as b from '#compiler/builders';
import { extract_identifiers, has_await_expression, is_primitive } from '../../../utils/ast.js';

/**
 * Wraps an async function body so that any `await` whose result is followed by
 * code that may read state/context (plus every subsequent `await` in the same
 * function) is pickled with `(await $.save(...))()`, and if any `await` was
 * pickled, wraps the body in `try { ... } finally { $.unsave(); }` so the restored
 * context cannot leak into foreign microtasks or concurrent SSR renders.
 *
 * @param {ESTree.Expression | ESTree.BlockStatement} body
 * @param {ESTree.Pattern[]} [params]
 * @returns {ESTree.ArrowFunctionExpression}
 */
export function async_arrow(body, params = []) {
	/** All awaits in `body` that need `(await $.save(...))()` */
	/** @type {Set<ESTree.AwaitExpression>} */
	const pickled = new Set();

	/** Awaits on the current control-flow path that haven't needed context yet */
	/** @type {Set<ESTree.AwaitExpression>} */
	let pending = new Set();

	/** Whether a pickled await has already executed on the current control-flow path */
	let has_pickled = false;

	let in_loop = false;
	let has_for_await = false;

	function tag_pending() {
		if (pending.size > 0) {
			for (const node of pending) {
				pickled.add(node);
			}
			pending.clear();
			has_pickled = true;
		}
	}

	/**
	 * @param {ESTree.Node} _
	 * @param {Context<ESTree.Node, null>} context
	 */
	function visit_and_tag_pending(_, context) {
		context.next();
		tag_pending();
	}

	/**
	 * @param {ESTree.Node} _
	 * @param {Context<ESTree.Node, null>} context
	 */
	function visit_loop(_, context) {
		// A later iteration can use context or suspend before the previously visited await.
		const was_in_loop = in_loop;
		in_loop = true;
		context.next();
		in_loop = was_in_loop;
	}

	// Pass 1: walk in execution order to discover which awaits need `$.save`
	walk(/** @type {ESTree.Node} */ (body), null, {
		// don't cross into nested functions
		FunctionDeclaration() {},
		FunctionExpression() {},
		ArrowFunctionExpression() {},

		AwaitExpression(node, context) {
			context.next();
			// `await` synchronously reads `.then` on its argument (which can read state/context),
			// and any await after a pickled await must also go through `$.save` to run `unsave()`
			tag_pending();
			if (has_pickled || in_loop) {
				pickled.add(node);
				has_pickled = true;
			} else {
				pending.add(node);
			}
		},

		CallExpression(node, context) {
			if (is_context_free_internal_call(node)) {
				for (const arg of node.arguments) {
					context.visit(arg);
				}
			} else {
				context.next();
				tag_pending();
			}
		},

		BinaryExpression(node, context) {
			context.next();
			if (
				node.operator !== '===' &&
				node.operator !== '!==' &&
				(!is_primitive(node.left) || !is_primitive(node.right))
			) {
				tag_pending();
			}
		},

		TemplateLiteral(node, context) {
			for (const expression of node.expressions) {
				context.visit(expression);
				if (!is_primitive(expression)) tag_pending();
			}
		},

		UnaryExpression(node, context) {
			context.next();
			if (
				node.operator === 'delete' ||
				((node.operator === '+' || node.operator === '-' || node.operator === '~') &&
					!is_primitive(node.argument))
			) {
				tag_pending();
			}
		},

		AssignmentExpression(node, context) {
			if (node.left.type === 'Identifier') {
				context.visit(node.right);
				if (
					node.operator !== '=' &&
					node.operator !== '&&=' &&
					node.operator !== '||=' &&
					node.operator !== '??='
				) {
					tag_pending();
				}
			} else if (node.left.type === 'MemberExpression') {
				context.visit(node.left);
				context.visit(node.right);
				tag_pending();
			} else {
				// destructuring pattern: RHS evaluates before pattern defaults/computed keys
				context.visit(node.right);
				context.visit(node.left);
				tag_pending();
			}
		},

		Property(node, context) {
			if (node.computed) {
				context.visit(node.key);
				if (!is_primitive(node.key)) tag_pending();
			}
			context.visit(node.value);
		},

		ClassExpression(node, context) {
			if (node.superClass) {
				context.visit(node.superClass);
				tag_pending();
			}
			context.visit(node.body);
		},

		ClassBody(node, context) {
			// All computed keys are evaluated before any static initializers or blocks.
			for (const member of node.body) {
				if (member.type !== 'StaticBlock' && member.computed) {
					context.visit(member.key);
					if (!is_primitive(member.key)) tag_pending();
				}
			}

			for (const member of node.body) {
				if (member.type === 'StaticBlock') {
					context.visit(member);
				} else if (member.type === 'PropertyDefinition' && member.static && member.value) {
					context.visit(member.value);
				}
			}
		},

		ConditionalExpression(node, context) {
			context.visit(node.test);

			const saved_pending = new Set(pending);
			const saved_pickled = has_pickled;

			context.visit(node.consequent);
			const consequent_pending = pending;
			const consequent_pickled = has_pickled;

			pending = saved_pending;
			has_pickled = saved_pickled;
			context.visit(node.alternate);

			for (const p of consequent_pending) pending.add(p);
			has_pickled ||= consequent_pickled;
		},

		DoWhileStatement: visit_loop,
		ForInStatement: visit_loop,
		ForOfStatement(node, context) {
			if (node.await) {
				tag_pending();
				has_for_await = true;
				has_pickled = true;
			}
			visit_loop(node, context);
		},
		ForStatement: visit_loop,
		WhileStatement: visit_loop,

		VariableDeclarator(node, context) {
			if (node.init) context.visit(node.init);
			if (node.id.type !== 'Identifier') {
				context.visit(node.id);
				tag_pending();
			}
		},

		ImportExpression: visit_and_tag_pending,
		MemberExpression: visit_and_tag_pending,
		NewExpression: visit_and_tag_pending,
		SpreadElement: visit_and_tag_pending,
		TaggedTemplateExpression: visit_and_tag_pending,
		UpdateExpression: visit_and_tag_pending
	});

	if (pickled.size === 0 && !has_for_await) {
		return b.arrow(params, body, true);
	}

	// A standalone loop has no continuation in this thunk. Its body handles cleanup.
	const standalone = body.type === 'BlockStatement' && body.body.length === 1 ? body.body[0] : null;

	// Pass 2: rewrite only the discovered awaits and wrap in `try { ... } finally { $.unsave(); }`
	const transformed = /** @type {ESTree.Expression | ESTree.BlockStatement} */ (
		walk(/** @type {ESTree.Node} */ (body), null, {
			FunctionDeclaration() {},
			FunctionExpression() {},
			ArrowFunctionExpression() {},

			LabeledStatement(node, context) {
				const body = /** @type {ESTree.Statement} */ (context.visit(node.body));
				// Keep labels on the loop itself so labelled `continue` remains valid.
				if (body.type === 'TryStatement' && node.body.type !== 'TryStatement') {
					body.block.body[0] = { ...node, body: body.block.body[0] };
					return body;
				}
				return { ...node, body };
			},

			ForOfStatement(node, context) {
				const loop = /** @type {ESTree.ForOfStatement} */ (context.next() ?? node);
				if (!node.await) return loop;

				// Iterator methods and the loop body each run with context, but the
				// implicit awaits between them must not leak it to other microtasks.
				const { left, right, body } = loop;
				const statements = [
					b.stmt(b.call('$$restore')),
					...(body.type === 'BlockStatement' ? body.body : [body])
				];
				const iteration = try_finally(b.block(statements), '$.unsave');
				const iterable = b.call('$.for_await', right, b.id('$$restore'), b.id('$.unsave'));
				const transformed = b.for_of(left, iterable, b.block([iteration]), true);
				return node === standalone ? transformed : try_finally(b.block([transformed]), '$$restore');
			},

			AwaitExpression(node, context) {
				const argument = /** @type {ESTree.Expression} */ (context.visit(node.argument));

				if (pickled.has(node)) {
					return b.call({ ...node, argument: b.call('$.save', argument) });
				}

				if (argument !== node.argument) {
					return { ...node, argument };
				}
			}
		})
	);

	const block =
		transformed.type === 'BlockStatement' ? transformed : b.block([b.return(transformed)]);
	const statements =
		standalone?.type === 'ForOfStatement' && standalone.await && pickled.size === 0
			? block
			: b.block([try_finally(block, '$.unsave')]);
	if (has_for_await) statements.body.unshift(b.const('$$restore', b.call('$.save_context')));
	return b.arrow(params, statements, true);
}

/**
 * @param {ESTree.BlockStatement} block
 * @param {string} cleanup
 * @returns {ESTree.TryStatement}
 */
function try_finally(block, cleanup) {
	return { type: 'TryStatement', block, finalizer: b.block([b.stmt(b.call(cleanup))]) };
}

/**
 * Matches internal compiler calls that don't read reactive state or component/SSR context
 * (`$.escape(...)`, `$.html(...)`, or `$$renderer.push(...)` with a non-function argument).
 * @param {ESTree.CallExpression} node
 */
function is_context_free_internal_call(node) {
	const callee = node.callee;

	const name =
		callee.type === 'Identifier'
			? callee.name
			: callee.type === 'MemberExpression' &&
				  !callee.computed &&
				  callee.object.type === 'Identifier' &&
				  callee.property.type === 'Identifier'
				? `${callee.object.name}.${callee.property.name}`
				: null;

	if (name === '$.escape' || name === '$.html') {
		// Don't preserve context for every `{await x}` or `{@html await x}` just in case
		// the value's `toString` or `Symbol.toPrimitive` calls `getContext`.
		return true;
	}

	if (
		name === '$$renderer.push' &&
		node.arguments.length === 1 &&
		node.arguments[0].type !== 'ArrowFunctionExpression' &&
		node.arguments[0].type !== 'FunctionExpression'
	) {
		return true;
	}

	return false;
}

/**
 * Transforms the body of the instance script in such a way that await expressions are made non-blocking as much as possible.
 *
 * Example Transformation:
 * ```js
 * let x = 1;
 * let data = await fetch('/api');
 * let y = data.value;
 * ```
 * becomes:
 * ```js
 * let x = 1;
 * var data, y;
 * var $$promises = $.run([
 *   () => data = await fetch('/api'),
 *   () => y = data.value
 * ]);
 * ```
 * where `$$promises` is an array of promises that are resolved in the order they are declared,
 * and which expressions in the template can await on like `await $$promises[0]` which means they
 * wouldn't have to wait for e.g. `$$promises[1]` to resolve.
 *
 * @param {ComponentAnalysis['instance_body']} instance_body
 * @param {ESTree.Expression} runner
 * @param {(node: ESTree.Node) => ESTree.Node} transform
 * @returns {Array<ESTree.Statement | ESTree.VariableDeclaration>}
 */
export function transform_body(instance_body, runner, transform) {
	// Any sync statements before the first await expression
	const statements = instance_body.sync.map(
		(node) => /** @type {ESTree.Statement | ESTree.VariableDeclaration} */ (transform(node))
	);

	// Declarations for the await expressions (they will assign to them; need to be hoisted to be available in whole instance scope)
	if (instance_body.declarations.length > 0) {
		statements.push(
			b.declaration(
				'var',
				instance_body.declarations.map((id) => b.declarator(id))
			)
		);
	}

	// Thunks for the await expressions
	if (instance_body.async.length > 0) {
		const hoisted = new Set(instance_body.declarations.map((id) => id.name));
		const thunks = instance_body.async.map((entry) => {
			/** @type {ESTree.Statement[]} */
			const entry_statements = [];

			for (const node of entry.nodes) {
				entry_statements.push(...transform_async_node(node, transform, hoisted));
			}

			if (entry_statements.length === 0) {
				// Keep indices stable for async sequencing while avoiding array holes in run([...]).
				return b.thunk(b.void0, false);
			}

			const body =
				entry_statements.length === 1 && entry_statements[0].type === 'ExpressionStatement'
					? entry_statements[0].expression
					: b.block(entry_statements);

			return entry.has_await ? b.unthunk(async_arrow(body)) : b.thunk(body);
		});

		// TODO get the `$$promises` ID from scope
		statements.push(b.var('$$promises', b.call(runner, b.array(thunks))));
	}

	return statements;
}

/**
 * @param {ESTree.Statement | ESTree.VariableDeclarator} node
 * @param {(node: ESTree.Node) => ESTree.Node} transform
 * @param {Set<string>} hoisted
 * @returns {ESTree.Statement[]}
 */
function transform_async_node(node, transform, hoisted) {
	if (node.type === 'VariableDeclarator') {
		const visited = /** @type {ESTree.VariableDeclaration | ESTree.EmptyStatement} */ (
			transform(b.var(node.id, node.init))
		);

		return visited.type === 'VariableDeclaration'
			? visited.declarations.map((node) => {
					// Only the original bindings were hoisted. Keep destructuring temporaries local.
					if (node.id.type === 'Identifier' && !hoisted.has(node.id.name)) {
						return b.var(node.id, node.init);
					}

					return b.stmt(b.assignment('=', node.id, node.init ?? b.void0));
				})
			: [];
	}

	if (node.type === 'ClassDeclaration') {
		const visited = /** @type {ESTree.ClassDeclaration} */ (transform(node));
		return [b.stmt(b.assignment('=', node.id, { ...visited, type: 'ClassExpression' }))];
	}

	if (node.type === 'ExpressionStatement') {
		// The expression may be a $inspect call, which will be transformed into an empty statement.
		const expression = /** @type {ESTree.Expression | ESTree.EmptyStatement} */ (
			transform(node.expression)
		);

		if (expression.type === 'EmptyStatement') {
			return [];
		}

		if (expression.type === 'AwaitExpression') {
			return [b.stmt(expression)];
		}

		return [b.stmt(b.unary('void', expression))];
	}

	const statement = /** @type {ESTree.Statement | ESTree.EmptyStatement} */ (transform(node));
	return statement.type === 'EmptyStatement' ? [] : [statement];
}

/**
 * Give each declaration tag its own run so it waits only for the bindings it
 * references, not for every preceding declaration in the fragment.
 * @param {ClientContext | ServerContext} context
 * @param {AST.ConstTag['metadata'] | AST.DeclarationTag['metadata']} metadata
 * @param {ESTree.VariableDeclaration} declaration
 */
export function build_async_declaration(context, metadata, declaration) {
	const server = context.state.options.generate === 'server';
	const ids = new Set();
	const assignments = [];

	for (const { id, init } of declaration.declarations) {
		for (const identifier of extract_identifiers(id)) {
			ids.add(identifier.name);
		}
		if (init) {
			assignments.push(b.stmt(b.assignment('=', /** @type {ESTree.Pattern} */ (id), init)));
		}
	}

	const thunks = [];
	const blockers = metadata.expression.blockers();
	if (server && blockers.elements.length === 1) {
		const blocker = /** @type {ESTree.Expression} */ (blockers.elements[0]);
		thunks.push(b.thunk(blocker));
	} else if (blockers.elements.length > 0) {
		thunks.push(b.thunk(b.call(server ? 'Promise.all' : '$.wait', blockers)));
	}

	const has_await = metadata.expression.has_await || assignments.some(has_await_expression);
	const body = assignments.length === 1 ? assignments[0].expression : b.block(assignments);
	thunks.push(has_await ? async_arrow(body) : b.thunk(body));

	return [
		...[...ids].map((name) => (declaration.kind === 'var' ? b.var(name) : b.let(name))),
		b.var(
			/** @type {ESTree.Identifier} */ (metadata.promises_id),
			b.call(server ? '$$renderer.run' : '$.run', b.array(thunks))
		)
	];
}
