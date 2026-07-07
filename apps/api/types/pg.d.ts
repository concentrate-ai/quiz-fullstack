// Minimal ambient types for `pg`.
// `@types/pg` is intentionally not in the dependency set; this declares just
// enough of the driver surface to construct a Pool and satisfy Kysely's
// structural `PostgresPool` contract.
declare module 'pg' {
  export interface PoolConfig {
    connectionString?: string;
    host?: string;
    port?: number;
    user?: string;
    password?: string;
    database?: string;
    max?: number;
    idleTimeoutMillis?: number;
    connectionTimeoutMillis?: number;
    ssl?: boolean | { rejectUnauthorized?: boolean };
  }

  export interface QueryResult<R = Record<string, unknown>> {
    command: string;
    rowCount: number | null;
    rows: R[];
    fields: unknown[];
  }

  export interface PoolClient {
    query<R = Record<string, unknown>>(
      sql: string,
      parameters?: ReadonlyArray<unknown>
    ): Promise<QueryResult<R>>;
    query<T>(cursor: T): T;
    release(err?: Error | boolean): void;
  }

  export class Pool {
    constructor(config?: PoolConfig);
    connect(): Promise<PoolClient>;
    query<R = Record<string, unknown>>(
      sql: string,
      parameters?: ReadonlyArray<unknown>
    ): Promise<QueryResult<R>>;
    query<T>(cursor: T): T;
    end(): Promise<void>;
    on(event: string, listener: (...args: unknown[]) => void): this;
  }

  export const types: {
    setTypeParser(oid: number, parseFn: (value: string) => unknown): void;
    builtins: Record<string, number>;
  };
}
