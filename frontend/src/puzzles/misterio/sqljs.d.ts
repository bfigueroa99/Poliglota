// Lo que el Misterio SQL usa de sql.js (SQLite compilado a WebAssembly), escrito aquí para no sumar @types/sql.js
// como otra dependencia. Si se sube sql.js, se revisa contra su API.

declare module 'sql.js' {
  export type SqlValue = number | string | Uint8Array | null;

  export interface Statement {
    step(): boolean;
    get(): SqlValue[];
    getColumnNames(): string[];
    getSQL(): string;
    free(): boolean;
  }

  export interface Database {
    run(sql: string): Database;
    iterateStatements(sql: string): IterableIterator<Statement>;
    close(): void;
  }

  export interface SqlJsStatic {
    Database: new () => Database;
  }

  export interface InitOptions {
    locateFile?: (file: string) => string;
    wasmBinary?: ArrayBuffer | Uint8Array;
  }

  export default function initSqlJs(options?: InitOptions): Promise<SqlJsStatic>;
}
