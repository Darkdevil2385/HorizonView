import type { KeyObject } from 'node:crypto';
export type Way = 'ask' | 'answer';
export function isKioskId(id: unknown): id is string;
export function commitOf(pub: string): string;
export function newPair(): { privateKey: KeyObject; pub: string };
export function agree(privateKey: KeyObject, theirs: string, id: string, devicePub: string, serverPub: string): { key: string; code: string };
export function seal(key: string, way: Way, id: string, count: number, body: string | Buffer): string;
export function sealed(key: string, way: Way, id: string, count: number, body: string | Buffer, given: unknown): boolean;
