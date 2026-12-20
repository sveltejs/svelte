import { onAnimationFrame } from 'svelte';

declare const running: boolean;
declare function draw(time: number): void;

onAnimationFrame((time) => running && draw(time));
