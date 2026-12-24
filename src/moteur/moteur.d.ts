/* eslint-disable @typescript-eslint/no-explicit-any */
export interface Match { ph: string; p?: number; ko?: number; fin?: boolean; h?: number; a?: number; sl: number; f: number; t: number; ps: number[][]; so: string | null; st: 'next' | 'live' | 'done'; ev: { t: string; s: number; no: number; min: number; p: number }[]; tie: boolean }
export interface Config { [k: string]: any; ice: string; rk: number; zn: number[]; fn: string[]; start: string; end: string; hj: { s?: string; e?: string }[]; per: number; dur: number; br: number; gap: number; sn: number; av: boolean; fm: string; k: number; q: number; rr: number; cl: boolean; solo: boolean; tb: string; pr: string; pt: any; nd: number; d0: string; tl?: any[]; sg?: string }
export interface Tournoi { name: string; teams: string[]; c: Config; ms: Match[]; P: number[][]; tl: any[]; rows: { x: any; i: number; t: number; h: number; g?: number }[]; br: { b: number; l: string; d?: number }[]; slots: number; days: number; end: number; len: number; ck: any; delay: number; pick: any; nums?: number[][]; fav?: number }
export const TOD: string
export function pl(n: number, a: string, b?: string): string
export function esc(s: unknown): string
export function eur(n: number): string
export function dfr(d: string): string
export function plus(d: string, n: number): string
export function setLogos(o: Record<string, string>): void
export function crest(n: string, z?: number, logo?: string | null): string
export const SP: any, PRE: Record<string, [string, any]>, LIM: Record<string, [number, number]>, PAL: Record<string, [string, number]>
export function ic(c: Config): [string, number]
export function defC(cat: string, n: number): Config
export function hmin(s: string): number
export function hh(m: number): string
export function norm(c: Config, n: number): Config & { nf: number }
export function rinkSvg(z: number, on: number[], r?: number, ed?: number): string
export function hj(c: Config, i: number): { s: string; e: string }
export function dayN(c: { d0: string }, i: number): string
export function dayL(c: Config, i: number): string
export function checkTL(L: Tournoi): { er: Record<number, 1>; ls: string[]; b2b: number }
export function mk(name: string, venue: string, teams: string[], c: Config): Tournoi
export function field(c: Config, f: number): string
export function sum(m: Match, k: number): number
export function team(L: Tournoi, m: Match, s: 'h' | 'a'): number | null
export function short(L: Tournoi, m: Match, s: 'h' | 'a'): string
export function tn(L: Tournoi, m: Match, s: 'h' | 'a'): string
export function live(L: Tournoi): number[]
export function nextSl(L: Tournoi): number
export function at(L: Tournoi, m: Match): number
export function mmss(s: number): string
export function needW(L: Tournoi, m: Match): boolean
export function goal(L: Tournoi, m: Match, k: number, p: number, no: number, min: number): void
export function perL(c: Config, i: number): string
export function bd(L: Tournoi, i: number): string
export function boards(L: Tournoi, f?: number): string
export function prog(L: Tournoi, o?: any): string
export function stands(L: Tournoi, c?: string): string
export function brk(L: Tournoi, un?: boolean): string
export function evs(L: Tournoi, m: Match, n?: number): string
export function rules(L: Tournoi): string
export function ppm(L: Tournoi): number
export function lgT(L: Tournoi, m: Match, s: 'h' | 'a', z: number): string
export function nettoyer(c: any, cat: string, places: number, debut: string, fin: string): Config
export function synchro(c: Config, n: number): Config
export function etatPropre(m: Match, e: any): void
export function etatDe(m: Match): any
export function defK(n: number): number
