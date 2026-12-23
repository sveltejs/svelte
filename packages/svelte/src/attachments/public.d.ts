/**
 * An [attachment](https://svelte.dev/docs/svelte/@attach) is a function that runs when an element is mounted
 * to the DOM, and optionally returns a function that is called when the element is later removed.
 *
 * It can be attached to an element with an `{@attach ...}` tag, or by spreading an object containing
 * a property created with [`createAttachmentKey`](https://svelte.dev/docs/svelte/svelte-attachments#createAttachmentKey).
 *
 * `T` is the type of the element. In components that use a [custom renderer](https://svelte.dev/docs/svelte/custom-renderers),
 * it can be any of the renderer's element nodes.
 */
export interface Attachment<T = Element> {
	(element: T): void | (() => void);
}

export * from './index.js';
