export interface LegacySessionCache<T> {
  run(factory: (isCurrent: () => boolean) => Promise<T | null>): Promise<T | null>;
  reset(): void;
  invalidate(): void;
}

export declare function createLegacySessionCache<T>(): LegacySessionCache<T>;
export declare function sessionCookieNames(cookieHeader: string, key: string | null): string[];
