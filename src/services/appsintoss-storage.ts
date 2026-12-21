import type { StoragePort } from '../core/store';
import type { AppsInTossStorageApi } from './appsintoss-sdk';

/** 실패한 쓰기를 다시 보내는 간격. 실패할 때마다 두 배로 늘린다. */
const firstRetryMs = 2_000;
const maxRetryMs = 60_000;

/** 끝나지 않을 수 있는 SDK 호출(브리지에 timeout이 없다)을 제한 시간 안에 끝낸다. */
export function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label: string,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * 비동기 토스 `Storage`를 동기 `StoragePort`로 맞추는 캐시.
 *
 * - `open()`이 정해진 키를 모두 미리 읽은 뒤에만 만들어진다. 읽기가 하나라도 실패하면 예외(저장 불가 처리는 호출자).
 * - `getItem`은 캐시에서 읽는다. 미리 읽지 않은 키는 예외라 `Store`가 `unavailable`이 된다(원본 보호).
 * - `setItem`·`removeItem`은 캐시를 바꾸고 쓰기를 직렬 큐에 넣은 뒤 바로 돌아온다. 그래서 `Store.flush()`의
 *   성공은 "쓰기 요청을 받았다"는 뜻이다(CrazyGames Data와 같다).
 * - 뒤에서 보낸 쓰기가 실패하면 그 값은 큐에 남아 점점 긴 간격(최대 1분)으로 다시 보낸다. 그동안 다음
 *   `setItem`·`removeItem` 호출은 한 번 예외를 던져 `Store`가 실패(재시도 가능)를 알게 한다.
 * - `namespace`는 실제 저장 키 앞에 붙는다(토스 사용자별로 기록을 나누는 데 쓴다).
 */
export class AppsInTossStorage implements StoragePort {
  private cache = new Map<string, string | null>();
  /** 아직 저장소에 기록하지 않은 최신 값. null은 삭제. */
  private pending = new Map<string, string | null>();
  private failed = false;
  private running?: Promise<void>;
  private retryTimer?: ReturnType<typeof setTimeout>;
  private retryMs = firstRetryMs;

  private constructor(
    private api: AppsInTossStorageApi,
    private namespace: string,
    initial: ReadonlyMap<string, string | null>,
    private writeTimeoutMs: number,
  ) {
    this.cache = new Map(initial);
  }

  static async open(
    api: AppsInTossStorageApi,
    keys: readonly string[],
    {
      namespace = '',
      timeoutMs = 10_000,
    }: { namespace?: string; timeoutMs?: number } = {},
  ): Promise<AppsInTossStorage> {
    const values = await Promise.all(
      keys.map((key) =>
        withTimeout(
          api.getItem(namespace + key),
          timeoutMs,
          `Apps in Toss Storage.getItem(${key})`,
        ),
      ),
    );
    const initial = new Map(
      keys.map((key, index) => [key, values[index] ?? null] as const),
    );
    return new AppsInTossStorage(api, namespace, initial, timeoutMs);
  }

  getItem(key: string): string | null {
    if (!this.cache.has(key))
      throw new Error(`Storage key was not preloaded: ${key}`);
    return this.cache.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.write(key, value);
  }
  removeItem(key: string) {
    this.write(key, null);
  }

  /** 큐에 쓰기가 남아 있는지(실패해 기다리는 값 포함). */
  get hasPendingWrites() {
    return this.pending.size > 0 || !!this.running;
  }

  /** 지금까지 받은 쓰기를 보내고 끝날 때까지 기다린다. 모두 기록했으면 true. 화면을 닫기 전에 쓴다. */
  async whenWritten(): Promise<boolean> {
    if (this.pending.size > 0 && !this.running) this.drain();
    while (this.running) await this.running;
    return this.pending.size === 0;
  }

  private write(key: string, value: string | null) {
    if (!this.cache.has(key))
      throw new Error(`Storage key was not preloaded: ${key}`);
    this.cache.set(key, value);
    this.pending.set(key, value);
    if (this.failed) {
      // 이전 쓰기 실패를 한 번 알린다. 값은 큐에 남아 다음 호출이나 whenWritten()이 다시 보낸다.
      this.failed = false;
      throw new Error('A previous Apps in Toss Storage write failed');
    }
    this.drain();
  }

  private drain() {
    if (this.running) return;
    clearTimeout(this.retryTimer);
    this.retryTimer = undefined;
    this.running = (async () => {
      try {
        while (this.pending.size > 0) {
          const [key, value] = this.pending.entries().next().value!;
          const request =
            value === null
              ? this.api.removeItem(this.namespace + key)
              : this.api.setItem(this.namespace + key, value);
          try {
            await withTimeout(
              request,
              this.writeTimeoutMs,
              `Apps in Toss Storage write(${key})`,
            );
          } catch (error) {
            console.warn('[Apps in Toss Storage]', error);
            this.failed = true;
            this.retryTimer = setTimeout(() => this.drain(), this.retryMs);
            this.retryMs = Math.min(this.retryMs * 2, maxRetryMs);
            return;
          }
          // 기다리는 동안 같은 키에 새 값이 들어왔으면 그 값을 남겨 다시 보낸다.
          if (this.pending.get(key) === value) this.pending.delete(key);
        }
        this.failed = false;
        this.retryMs = firstRetryMs;
      } finally {
        this.running = undefined;
      }
    })();
  }
}
