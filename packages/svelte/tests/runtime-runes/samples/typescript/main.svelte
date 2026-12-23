<script module lang="ts">
	interface Hello {
		message: 'hello';
	}
	type Goodbye = { message: 'goodbye' };

	function this_fn(this: any) {
		console.log(this);
	}

	function foo<T>(): string {
		return ""!;
	}

	class Foo<T> {
		public name: string;
		declare bar: string;
		x = 'x' as const;
		constructor(name: string) {
			this.name = name;
		}
	}

	class MyClass implements Hello {}

	abstract class MyAbstractClass {
		abstract x(): void;
		abstract z: number;
		y() {}
	}
	class WithTypeOnlyMembers {
		[key: string]: any;
		method(a: string): string;
		method(a: number): number;
		method(a: any) {
			return a;
		}
	}
	class Subclass extends Foo<string> {
		constructor(value: string) {
			super(value);
		}
	}

	declare const declared_const: number;
	declare function declared_fn(): void;
	declare class declared_class {
		foo: number;
	}

	declare module 'foobar' {}
	declare module 'foobaz' {
		const value: string;
		export default value;
	}
	declare global {
		var declared_global: string;
		interface Window {
			foo: string;
		}
	}
	declare namespace DeclaredNamespace {
		const foo: string;
		class Bar {}
	}
	declare namespace Declared.Nested {
		let foo: string;
	}
	declare enum DeclaredEnum {
		A
	}
	namespace SomeNamespace {
		export type Foo = true;
	}
	namespace Some.Nested.Namespace {
		export type Foo = true;
	}
	import type fs = require('fs');

	export function overload(a: boolean): boolean;
	export function overload(b: string): number;
	export function overload(c: any): any {}

	export type { Hello };

	const TypedFoo = Foo<true>;
	const typeAssertion = <boolean>true;
	const x = foo<true>();
</script>

<script>
	import type { Foo } from './types';
	import { type Bar, type Baz } from './types';

	let count = $state(new WithTypeOnlyMembers().method(0));
	const person = {
		message: 'goodbye'
	} satisfies Goodbye;
</script>

<button on:click={(e: MouseEvent) => {
		const next: number = count + 1;
		count = next! as number;
	}}
	>clicks: {count}</button
>
