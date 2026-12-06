/**
 * Minimal typings for `node:sqlite`.
 *
 * The built-in module exists since Node 22.5 (flag-free since 23.4) but the
 * installed @types/node version predates it, so we describe the small surface
 * we use. Remove this file if @types/node is upgraded to >= 24.
 */
declare module 'node:sqlite' {
  export type SupportedValueType =
    | null
    | number
    | bigint
    | string
    | Uint8Array;

  export interface StatementResultingChanges {
    changes: number | bigint;
    lastInsertRowid: number | bigint;
  }

  export class StatementSync {
    run(...params: SupportedValueType[]): StatementResultingChanges;
    get<T = Record<string, unknown>>(...params: SupportedValueType[]): T | undefined;
    all<T = Record<string, unknown>>(...params: SupportedValueType[]): T[];
  }

  export class DatabaseSync {
    constructor(path: string, options?: { open?: boolean; readOnly?: boolean });
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}
