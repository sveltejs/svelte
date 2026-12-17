import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { Renderer, SSRState } from './renderer.js';
import type { Component } from 'svelte';
import { onDestroy } from '../../index-server.js';
import { disable_async_mode_flag, enable_async_mode_flag } from '../flags/index.js';
import { getAbortSignal } from './abort-signal.js';
import { deferred } from '../shared/utils.js';

test('render result properties are inherited', () => {
	const result = Renderer.render((() => {}) as unknown as Component);

	expect(Object.hasOwn(result, 'head')).toBe(false);
	expect(Object.hasOwn(result, 'body')).toBe(false);
	expect(Object.hasOwn(result, 'html')).toBe(false);
	expect(Object.hasOwn(result, 'hashes')).toBe(false);
	expect(Object.hasOwn(result, 'then')).toBe(false);
});

test('collects synchronous body content by default', () => {
	const component = (renderer: Renderer) => {
		renderer.push('a');
		renderer.child(($$renderer) => {
			$$renderer.push('b');
		});
		renderer.push('c');
	};

	const { head, body } = Renderer.render(component as unknown as Component);
	expect(head).toBe('');
	expect(body).toBe('<!--[-->abc<!--]-->');
});

test('child type switches content area (head vs body)', () => {
	const component = (renderer: Renderer) => {
		renderer.push('a');
		renderer.head(($$renderer) => {
			$$renderer.push('<title>T</title>');
		});
		renderer.push('b');
	};

	const { head, body } = Renderer.render(component as unknown as Component);
	expect(head).toBe('<title>T</title>');
	expect(body).toBe('<!--[-->ab<!--]-->');
});

test('child inherits parent type when not specified', () => {
	const component = (renderer: Renderer) => {
		renderer.head((renderer) => {
			renderer.push('<meta name="x"/>');
			renderer.child((renderer) => {
				renderer.push('<style>/* css */</style>');
			});
		});
	};

	const { head, body } = Renderer.render(component as unknown as Component);
	expect(body).toBe('<!--[--><!--]-->');
	expect(head).toBe('<meta name="x"/><style>/* css */</style>');
});

test('renders the title after the rest of the head', () => {
	const component = (renderer: Renderer) => {
		renderer.head(($$renderer) => {
			$$renderer.title(($$renderer) => $$renderer.push('<title>T</title>'));
			$$renderer.push('<meta name="x"/>');
		});
	};

	const { head } = Renderer.render(component as unknown as Component);
	expect(head).toBe('<meta name="x"/><title>T</title>');
});

test('renders the last title in document order', () => {
	const component = (renderer: Renderer) => {
		renderer.head(($$renderer) => {
			$$renderer.child(($$renderer) => {
				$$renderer.title(($$renderer) => $$renderer.push('<title>A</title>'));
			});
			$$renderer.title(($$renderer) => $$renderer.push('<title>B</title>'));
		});
		renderer.head(($$renderer) => {
			$$renderer.title(($$renderer) => $$renderer.push('<title>C</title>'));
			$$renderer.title(($$renderer) => $$renderer.push('<title>D</title>'));
		});
	};

	const { head } = Renderer.render(component as unknown as Component);
	expect(head).toBe('<title>D</title>');
});

test('does not render a title from inside a failed boundary', () => {
	const component = (renderer: Renderer) => {
		renderer.head(($$renderer) => {
			$$renderer.title(($$renderer) => $$renderer.push('<title>outside</title>'));
		});
		renderer.boundary({ failed: (renderer) => renderer.push('failed') }, (renderer) => {
			renderer.head(($$renderer) => {
				$$renderer.title(($$renderer) => $$renderer.push('<title>inside</title>'));
			});
			throw new Error('oops');
		});
	};

	const { head } = Renderer.render(
		component as unknown as Component,
		{ transformError: () => 'transformed' } as any
	);
	expect(head).toBe('<title>outside</title>');
});

test('creating an async child in a sync context throws', () => {
	const component = (renderer: Renderer) => {
		renderer.push('a');
		renderer.child(async ($$renderer) => {
			await Promise.resolve();
			$$renderer.push('x');
		});
	};

	expect(() => Renderer.render(component as unknown as Component).head).toThrow('await_invalid');
	expect(() => Renderer.render(component as unknown as Component).html).toThrow('await_invalid');
	expect(() => Renderer.render(component as unknown as Component).body).toThrow('await_invalid');
});

test('local state is shallow-copied to children', () => {
	const root = new Renderer(new SSRState('sync'));
	root.local.select_value = 'A';
	let child: InstanceType<typeof Renderer> | undefined;
	root.child(($$renderer) => {
		child = $$renderer;
	});

	expect(child!.local.select_value).toBe('A');
	child!.local.select_value = 'B';
	expect(root.local.select_value).toBe('A');
});

test('subsume replaces tree content and state from other', () => {
	const a = new Renderer(new SSRState('async'));
	a.type = 'head';

	a.push('<meta />');
	a.local.select_value = 'A';

	const b = new Renderer(new SSRState('async'));
	b.child(async ($$renderer) => {
		await Promise.resolve();
		$$renderer.push('body');
	});
	b.global.css.add({ hash: 'h', code: 'c' });
	b.local.select_value = 'B';
	b.promise = Promise.resolve();

	a.subsume(b);

	expect(a.type).toBe('body');
	expect(a.local.select_value).toBe('B');
	expect(a.promise).toBe(b.promise);
});

test('subsume refuses to switch modes', () => {
	const a = new Renderer(new SSRState('sync'));
	a.type = 'head';

	a.push('<meta />');
	a.local.select_value = 'A';

	const b = new Renderer(new SSRState('async'));
	b.child(async ($$renderer) => {
		await Promise.resolve();
		$$renderer.push('body');
	});
	b.global.css.add({ hash: 'h', code: 'c' });
	b.local.select_value = 'B';
	b.promise = Promise.resolve();

	expect(() => a.subsume(b)).toThrow(
		"invariant: A renderer cannot switch modes. If you're seeing this, there's a compiler bug. File an issue!"
	);
});

test('SSRState uid generator uses prefix', () => {
	const state = new SSRState('sync', 'id-');
	expect(state.uid()).toBe('id-s1');
});

test('selects an option with an explicit value', () => {
	const component = (renderer: Renderer) => {
		renderer.select({ value: 2 }, (renderer) => {
			renderer.option({ value: 1 }, (renderer) => renderer.push('one'));
			renderer.option({ value: 2 }, (renderer) => renderer.push('two'));
			renderer.option({ value: 3 }, (renderer) => renderer.push('three'));
		});
	};

	const { head, body } = Renderer.render(component as unknown as Component);
	expect(head).toBe('');
	expect(body).toBe(
		'<!--[--><select><option value="1">one</option><option value="2" selected="">two</option><option value="3">three</option></select><!--]-->'
	);
});

test('selects an option with an implicit value', () => {
	const component = (renderer: Renderer) => {
		renderer.select({ value: 'two' }, (renderer) => {
			renderer.option({}, (renderer) => renderer.push('one'));
			renderer.option({}, (renderer) => renderer.push('two'));
			renderer.option({}, (renderer) => renderer.push('three'));
		});
	};

	const { head, body } = Renderer.render(component as unknown as Component);
	expect(head).toBe('');
	expect(body).toBe(
		'<!--[--><select><option>one</option><option selected="">two</option><option>three</option></select><!--]-->'
	);
});

test('select merges scoped css hash with static class', () => {
	const component = (renderer: Renderer) => {
		renderer.select(
			{ class: 'foo', value: 'foo' },
			(renderer) => {
				renderer.option({ value: 'foo' }, (renderer) => renderer.push('foo'));
			},
			'svelte-hash'
		);
	};

	const { head, body } = Renderer.render(component as unknown as Component);
	expect(head).toBe('');
	expect(body).toBe(
		'<!--[--><select class="foo svelte-hash"><option value="foo" selected="">foo</option></select><!--]-->'
	);
});

describe('boundary hydration comment escaping', () => {
	const failed_snippet = (renderer: Renderer, error: unknown) => {
		renderer.push(`<p>${(error as { message: string }).message}</p>`);
	};

	const transform = (error: unknown) => ({ message: (error as Error).message });

	const payloads = [
		{
			name: 'escapes -->',
			input: '--><img src=x onerror=alert(1)><!--',
			expected: '{"message":"--\\u003e\\u003cimg src=x onerror=alert(1)\\u003e\\u003c!--"}'
		},
		{
			name: 'escapes <!--',
			input: '<!--<script>alert(1)</script>',
			expected: '{"message":"\\u003c!--\\u003cscript\\u003ealert(1)\\u003c/script\\u003e"}'
		},
		{ name: 'escapes <!-->', input: '<!-->', expected: '{"message":"\\u003c!--\\u003e"}' },
		{ name: 'escapes <!--->', input: '<!--->', expected: '{"message":"\\u003c!---\\u003e"}' },
		{
			name: 'escapes multiple -->',
			input: '-->one-->two-->',
			expected: '{"message":"--\\u003eone--\\u003etwo--\\u003e"}'
		},
		{ name: 'escapes --->', input: '--->', expected: '{"message":"---\\u003e"}' },
		{ name: 'no double-encoding', input: '--\\u003e', expected: '{"message":"--\\\\u003e"}' },
		{
			name: 'the terrifying special pointy boy',
			input: '--!>ooh, what an exotic closing comment tag',
			expected: '{"message":"--!\\u003eooh, what an exotic closing comment tag"}'
		}
	];

	type RenderFn = (input: string) => Promise<string> | string;

	const paths: Array<{ path: string; async: boolean; render: RenderFn }> = [
		{
			path: 'sync children, sync transformError',
			async: false,
			render: (input) => {
				const component = (renderer: Renderer) => {
					renderer.boundary({ failed: failed_snippet }, () => {
						throw new Error(input);
					});
				};
				return Renderer.render(
					component as unknown as Component,
					{ transformError: transform } as any
				).body;
			}
		},
		{
			path: 'sync children, async transformError',
			async: true,
			render: async (input) => {
				const component = (renderer: Renderer) => {
					renderer.boundary({ failed: failed_snippet }, () => {
						throw new Error(input);
					});
				};
				return (
					await Renderer.render(
						component as unknown as Component,
						{
							transformError: (error: unknown) => Promise.resolve(transform(error))
						} as any
					)
				).body;
			}
		},
		{
			path: 'async children throw',
			async: true,
			render: async (input) => {
				const component = (renderer: Renderer) => {
					renderer.boundary({ failed: failed_snippet }, async () => {
						await Promise.resolve();
						throw new Error(input);
					});
				};
				return (
					await Renderer.render(
						component as unknown as Component,
						{
							transformError: transform
						} as any
					)
				).body;
			}
		}
	];

	describe.each(paths)('$path', ({ async: needs_async, render }) => {
		if (needs_async) {
			beforeAll(() => enable_async_mode_flag());
			afterAll(() => disable_async_mode_flag());
		}

		test.each(payloads)('$name', async ({ input, expected }) => {
			const body = await render(input);

			// Extract the content between <!--[? and the first -->
			// If escaping is broken, an unescaped --> in the JSON will truncate
			// the match and the content won't equal the expected escaped JSON.
			const match = body.match(/<!--\[\?(.+?)-->/);
			expect(match, 'expected a hydration comment in output').toBeTruthy();
			expect(match![1]).toBe(expected);
		});
	});
});

describe('async', () => {
	beforeAll(() => {
		enable_async_mode_flag();
	});

	afterAll(() => {
		disable_async_mode_flag();
	});

	test('awaiting renderer gets async content', async () => {
		const component = (renderer: Renderer) => {
			renderer.push('1');
			renderer.child(async ($$renderer) => {
				await Promise.resolve();
				$$renderer.push('2');
			});
			renderer.push('3');
		};

		const result = await Renderer.render(component as unknown as Component);
		expect(result.head).toBe('');
		expect(result.body).toBe('<!--[-->123<!--]-->');
		expect(() => result.html).toThrow('html_deprecated');
	});

	test('does not render a title from inside a boundary that fails asynchronously', async () => {
		const component = (renderer: Renderer) => {
			renderer.head(($$renderer) => {
				$$renderer.title(($$renderer) => $$renderer.push('<title>outside</title>'));
			});
			renderer.boundary({ failed: (renderer) => renderer.push('failed') }, (renderer) => {
				renderer.head(($$renderer) => {
					$$renderer.title(($$renderer) => $$renderer.push('<title>inside</title>'));
				});
				renderer.child(async () => {
					await Promise.resolve();
					throw new Error('oops');
				});
			});
		};

		const { head, body } = await Renderer.render(
			component as unknown as Component,
			{ transformError: () => 'transformed' } as any
		);
		expect(body).toContain('failed');
		expect(head).toBe('<title>outside</title>');
	});

	test('renders the last title in document order, regardless of when it resolves', async () => {
		const component = (renderer: Renderer) => {
			renderer.head(($$renderer) => {
				$$renderer.title(($$renderer) => {
					$$renderer.push(async () => {
						await new Promise((resolve) => setTimeout(resolve, 10));
						return '<title>A</title>';
					});
				});
				$$renderer.title(($$renderer) => {
					$$renderer.push(async () => {
						await Promise.resolve();
						return '<title>B</title>';
					});
				});
			});
		};

		const { head } = await Renderer.render(component as unknown as Component);
		expect(head).toBe('<title>B</title>');
	});

	test('push accepts async functions in async context', async () => {
		const component = (renderer: Renderer) => {
			renderer.push('a');
			renderer.push(async () => {
				await Promise.resolve();
				return 'b';
			});
			renderer.push('c');
		};

		const { head, body } = await Renderer.render(component as unknown as Component);
		expect(head).toBe('');
		expect(body).toBe('<!--[-->abc<!--]-->');
	});

	test('push handles async functions with different timing', async () => {
		const component = (renderer: Renderer) => {
			renderer.push(async () => {
				await Promise.resolve();
				return 'fast';
			});
			renderer.push(async () => {
				await new Promise((resolve) => setTimeout(resolve, 10));
				return 'slow';
			});
			renderer.push('sync');
		};

		const { head, body } = await Renderer.render(component as unknown as Component);
		expect(head).toBe('');
		expect(body).toBe('<!--[-->fastslowsync<!--]-->');
	});

	test('push async functions work with head content type', async () => {
		const component = (renderer: Renderer) => {
			renderer.head(($$renderer) => {
				$$renderer.push(async () => {
					await Promise.resolve();
					return '<title>Async Title</title>';
				});
			});
		};

		const { head, body } = await Renderer.render(component as unknown as Component);
		expect(body).toBe('<!--[--><!--]-->');
		expect(head).toBe('<title>Async Title</title>');
	});

	test('push async functions can be mixed with child renderers', async () => {
		const component = (renderer: Renderer) => {
			renderer.push('start-');
			renderer.push(async () => {
				await Promise.resolve();
				return 'async-';
			});
			renderer.child(($$renderer) => {
				$$renderer.push('child-');
			});
			renderer.push('-end');
		};

		const { head, body } = await Renderer.render(component as unknown as Component);
		expect(head).toBe('');
		expect(body).toBe('<!--[-->start-async-child--end<!--]-->');
	});

	test('push async functions are not supported in sync context', () => {
		const component = (renderer: Renderer) => {
			renderer.push('a');
			renderer.push(() => Promise.resolve('b'));
		};

		expect(() => Renderer.render(component as unknown as Component).body).toThrow('await_invalid');
		expect(() => Renderer.render(component as unknown as Component).html).toThrow('await_invalid');
		expect(() => Renderer.render(component as unknown as Component).head).toThrow('await_invalid');
	});

	test('on_destroy yields callbacks in the correct order', async () => {
		const destroyed: string[] = [];
		const component = (renderer: Renderer) => {
			renderer.component((renderer) => {
				renderer.on_destroy(() => destroyed.push('a'));
				// children should not alter relative order
				renderer.child(async (renderer) => {
					await Promise.resolve();
					renderer.on_destroy(() => destroyed.push('b'));
					renderer.on_destroy(() => destroyed.push('b*'));
				});
				// but child components should
				renderer.component((renderer) => {
					renderer.on_destroy(() => destroyed.push('c'));
				});
				renderer.child((renderer) => {
					renderer.on_destroy(() => destroyed.push('d'));
				});
				renderer.component((renderer) => {
					renderer.on_destroy(() => destroyed.push('e'));
				});
			});
		};

		await Renderer.render(component as unknown as Component);
		expect(destroyed).toEqual(['c', 'e', 'a', 'b', 'b*', 'd']);
	});

	test('on_destroy runs nested components first, wherever they are', async () => {
		const destroyed: string[] = [];
		const component = (renderer: Renderer) => {
			renderer.component((renderer) => {
				renderer.child((renderer) => {
					renderer.on_destroy(() => destroyed.push('a'));
					renderer.component((renderer) => {
						renderer.child((renderer) => {
							renderer.component((renderer) => {
								renderer.on_destroy(() => destroyed.push('b'));
							});
							renderer.on_destroy(() => destroyed.push('c'));
						});
						renderer.on_destroy(() => destroyed.push('d'));
					});
					renderer.child((renderer) => {
						renderer.on_destroy(() => destroyed.push('e'));
					});
				});
				renderer.on_destroy(() => destroyed.push('f'));
			});
		};

		await Renderer.render(component as unknown as Component);
		expect(destroyed).toEqual(['b', 'd', 'c', 'f', 'a', 'e']);
	});

	test('on_destroy callbacks run when a sync render throws', () => {
		const destroyed: string[] = [];
		const component = (renderer: Renderer) => {
			renderer.component((renderer) => {
				renderer.on_destroy(() => destroyed.push('a'));
				renderer.child(() => {
					throw new Error('boom');
				});
			});
		};

		expect(() => Renderer.render(component as unknown as Component).body).toThrow('boom');
		expect(destroyed).toEqual(['a']);
	});

	test('on_destroy runs for children replaced by a failed snippet', () => {
		const destroyed: string[] = [];
		const component = (renderer: Renderer) => {
			renderer.boundary({ failed: (renderer) => renderer.push('failed') }, (renderer) => {
				renderer.component((renderer) => {
					renderer.on_destroy(() => destroyed.push('sibling'));
					renderer.push('discarded');
				});
				renderer.component((renderer) => {
					renderer.on_destroy(() => destroyed.push('thrower'));
					throw new Error('boom');
				});
			});
		};

		const { body } = Renderer.render(
			component as unknown as Component,
			{
				transformError: () => 'error'
			} as any
		);
		expect(body).toBe('<!--[--><!--[?"error"-->failed<!--]--><!--]-->');
		expect(destroyed).toEqual(['sibling', 'thrower']);
	});

	test('cleans up the failed snippet without waiting for discarded work', async () => {
		const destroyed: string[] = [];
		const { promise, resolve } = deferred();
		const failed = (renderer: Renderer) => {
			renderer.component((renderer) => {
				renderer.on_destroy(() => destroyed.push('fallback'));
				renderer.push('failed');
			});
		};
		const component = (renderer: Renderer) => {
			renderer.boundary({ failed }, (renderer) => {
				renderer.component(async (renderer) => {
					await promise;
					renderer.on_destroy(() => destroyed.push('late'));
				});
				return Promise.reject(new Error('boom'));
			});
		};

		const { body } = await Renderer.render(
			component as unknown as Component,
			{
				transformError: () => 'error'
			} as any
		);
		expect(body).toContain('failed');
		expect(destroyed).toEqual(['fallback']);

		resolve();
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(destroyed).toEqual(['fallback', 'late']);
	});

	test('discarded components finish initialization without starting blocked subscriptions', async () => {
		const events: string[] = [];
		const { promise, resolve } = deferred();
		const component = (renderer: Renderer) => {
			renderer.boundary({ failed: (renderer) => renderer.push('failed') }, (renderer) => {
				renderer.component((renderer) => {
					let cleanup: () => void;
					renderer.on_destroy(() => cleanup());
					const blockers = renderer.run([
						async () => {
							await promise;
							cleanup = () => events.push('cleanup');
						}
					]);
					// As emitted for a store read blocked on an await
					let unsubscribe: (() => void) | undefined;
					renderer.async(blockers, () => {
						events.push('subscribe');
						unsubscribe = () => events.push('unsubscribe');
					});
					renderer.on_destroy(() => unsubscribe?.());
				});
				throw new Error('boom');
			});
		};

		const { body } = await Renderer.render(
			component as unknown as Component,
			{
				transformError: () => 'error'
			} as any
		);
		expect(body).toContain('failed');
		expect(events).toEqual([]);
		resolve();
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(events).toEqual(['cleanup']);
	});

	test.each(['block', 'option'])(
		'a late component in a discarded %s is destroyed after setup',
		async (kind) => {
			const events: string[] = [];
			const { promise, resolve } = deferred();
			const block = (renderer: Renderer) => {
				renderer.child(async (renderer) => {
					await promise;
					renderer.component((renderer) => {
						renderer.on_destroy(() => events.push('destroy'));
						events.push('setup');
					});
				});
			};
			const component = (renderer: Renderer) => {
				renderer.boundary({ failed: (renderer) => renderer.push('failed') }, (renderer) => {
					if (kind === 'option') renderer.option({}, block);
					else block(renderer);
					throw new Error('boom');
				});
			};

			await Renderer.render(
				component as unknown as Component,
				{
					transformError: () => 'error'
				} as any
			);
			resolve();
			await new Promise((resolve) => setTimeout(resolve, 0));
			expect(events).toEqual(['setup', 'destroy']);
		}
	);

	test('onDestroy in a discarded failed snippet runs after its async transform', async () => {
		const events: string[] = [];
		const { promise, resolve } = deferred<string>();
		const component = (renderer: Renderer) => {
			renderer.component((renderer) => {
				renderer.boundary({ failed: (renderer) => renderer.push('outer') }, (renderer) => {
					const failed = () => {
						onDestroy(() => events.push('destroy'));
						events.push('setup');
					};
					renderer.boundary({ failed }, () => {
						throw new Error('inner');
					});
					throw new Error('outer');
				});
			});
		};

		const { body } = await Renderer.render(
			component as unknown as Component,
			{
				transformError: (error: Error) => (error.message === 'inner' ? promise : 'outer')
			} as any
		);
		expect(body).toContain('outer');
		expect(events).toEqual([]);
		resolve('inner');
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(events).toEqual(['setup', 'destroy']);
	});

	test('discarded boundary-level async const does not block the fallback or teardown', async () => {
		const events: string[] = [];
		const { promise, reject } = deferred();
		const component = (renderer: Renderer) => {
			renderer.component((renderer) => {
				renderer.on_destroy(() => events.push('parent'));
				renderer.boundary({ failed: (renderer) => renderer.push('failed') }, (renderer) => {
					renderer.run([() => promise]);
					renderer.component((renderer) => renderer.on_destroy(() => events.push('sibling')));
					throw new Error('boom');
				});
			});
		};

		const { body } = await Renderer.render(
			component as unknown as Component,
			{
				transformError: () => 'error'
			} as any
		);
		expect(body).toContain('failed');
		expect(events).toEqual(['sibling', 'parent']);
		reject(new Error('discarded'));
	});

	test('a discarded parent can cancel a child task from onDestroy', async () => {
		const events: string[] = [];
		const component = (renderer: Renderer) => {
			renderer.boundary({ failed: (renderer) => renderer.push('failed') }, (renderer) => {
				renderer.component((renderer) => {
					const controller = new AbortController();
					renderer.on_destroy(() => {
						events.push('parent');
						controller.abort();
					});
					renderer.component((renderer) => {
						renderer.push(
							() =>
								new Promise((resolve) => {
									controller.signal.addEventListener('abort', () => {
										events.push('abort');
										resolve('');
									});
								})
						);
					});
				});
				return Promise.reject(new Error('boom'));
			});
		};

		const { body } = await Renderer.render(
			component as unknown as Component,
			{
				transformError: () => 'error'
			} as any
		);
		expect(body).toContain('failed');
		expect(events).toEqual(['parent', 'abort']);
	});

	test('on_destroy callbacks run when an async render rejects', async () => {
		const destroyed: string[] = [];
		const component = (renderer: Renderer) => {
			renderer.component((renderer) => {
				renderer.on_destroy(() => destroyed.push('a'));
				renderer.child(async () => {
					await Promise.resolve();
					throw new Error('boom');
				});
			});
		};

		await expect(Renderer.render(component as unknown as Component)).rejects.toThrow('boom');
		expect(destroyed).toEqual(['a']);
	});

	test('on_destroy waits for in-flight renderers when an async render rejects', async () => {
		const events: string[] = [];
		let initialised = false;

		const component = (renderer: Renderer) => {
			renderer.component((renderer) => {
				// rejects while the sibling component below is still in flight
				renderer.child(async () => {
					await Promise.resolve();
					throw new Error('boom');
				});

				renderer.component((renderer) => {
					renderer.on_destroy(() => events.push(`before-await (initialised: ${initialised})`));
					renderer.child(async () => {
						await new Promise((f) => setTimeout(f, 10));
						initialised = true;
						renderer.on_destroy(() => events.push('after-await'));
					});
				});
			});
		};

		await expect(Renderer.render(component as unknown as Component)).rejects.toThrow('boom');
		expect(events).toEqual(['before-await (initialised: true)', 'after-await']);
	});

	test('aborts in-flight renderers before waiting for them', async () => {
		const events: string[] = [];
		const component = (renderer: Renderer) => {
			renderer.component((renderer) => {
				renderer.child(async () => {
					await Promise.resolve();
					throw new Error('boom');
				});

				renderer.component((renderer) => {
					renderer.on_destroy(() => events.push('destroyed'));
					renderer.child(async () => {
						const signal = getAbortSignal();
						await new Promise((_, reject) => {
							signal.addEventListener('abort', () => reject(signal.reason), { once: true });
						});
					});
				});
			});
		};

		await expect(Renderer.render(component as unknown as Component)).rejects.toThrow('boom');
		expect(events).toEqual(['destroyed']);
	});

	test('on_destroy waits for every run invocation when an async render rejects', async () => {
		const events: string[] = [];
		let initialised = false;
		const component = (renderer: Renderer) => {
			renderer.component((renderer) => {
				renderer.on_destroy(() => events.push(`destroyed (initialised: ${initialised})`));
				renderer.run([
					async () => {
						await new Promise((resolve) => setTimeout(resolve, 10));
						initialised = true;
						renderer.on_destroy(() => events.push('destroyed after await'));
					}
				]);
				renderer.run([
					async () => {
						await Promise.resolve();
						throw new Error('boom');
					}
				]);
			});
		};

		await expect(Renderer.render(component as unknown as Component)).rejects.toThrow('boom');
		expect(events).toEqual(['destroyed (initialised: true)', 'destroyed after await']);
	});

	test('abort signals are scoped to a render', async () => {
		let signal: AbortSignal;
		let start!: () => void;
		let resume!: () => void;
		const started = new Promise<void>((resolve) => (start = resolve));
		const resumed = new Promise<void>((resolve) => (resume = resolve));
		const component = (renderer: Renderer) => {
			renderer.child(async () => {
				signal = getAbortSignal();
				start();
				await resumed;
			});
		};

		const first_render = Promise.resolve(Renderer.render(component as unknown as Component));
		await started;
		await Renderer.render((() => {}) as unknown as Component);
		expect(signal!.aborted).toBe(false);

		resume();
		await first_render;
		expect(signal!.aborted).toBe(true);
	});

	test('a throwing on_destroy callback does not mask a sync render error', () => {
		const destroyed: string[] = [];
		const component = (renderer: Renderer) => {
			renderer.component((renderer) => {
				renderer.on_destroy(() => {
					destroyed.push('a');
					throw new Error('cleanup failed');
				});
				renderer.on_destroy(() => destroyed.push('b'));
				renderer.child(() => {
					throw new Error('boom');
				});
			});
		};

		expect(() => Renderer.render(component as unknown as Component).body).toThrow('boom');
		expect(destroyed).toEqual(['a', 'b']);
	});

	test('a throwing on_destroy callback does not mask an async render error', async () => {
		const destroyed: string[] = [];
		const component = (renderer: Renderer) => {
			renderer.component((renderer) => {
				renderer.on_destroy(() => {
					destroyed.push('a');
					throw new Error('cleanup failed');
				});
				renderer.on_destroy(() => destroyed.push('b'));
				renderer.child(async () => {
					await Promise.resolve();
					throw new Error('boom');
				});
			});
		};

		await expect(Renderer.render(component as unknown as Component)).rejects.toThrow('boom');
		expect(destroyed).toEqual(['a', 'b']);
	});
});
