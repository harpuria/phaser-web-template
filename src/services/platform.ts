export type ServiceResult =
  | { status: 'completed'; mock: boolean }
  | {
      status:
        'unavailable' | 'consent-required' | 'busy' | 'cancelled' | 'error';
    };

/**
 * 보유 중인 상품 조회 결과. `products`는 플랫폼이 확인한 상품 id 목록이다.
 * `mock: true`(개발용 Mock)는 실제 구매 기록이 아니므로 저장하거나 실제 권한으로 쓰지 않는다.
 */
export type EntitlementResult =
  | { status: 'completed'; mock: boolean; products: readonly string[] }
  | { status: 'unavailable' | 'error' };

export type AdState = 'idle' | 'requesting' | 'playing';
export type PlatformEnvironment =
  'mock' | 'disabled' | 'local' | 'crazygames' | 'appsintoss';

/** 화면 가장자리에서 비워 둘 여백(CSS px). 앱인토스처럼 호스트가 알려 주는 Safe Area. */
export interface SafeAreaInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface PlatformAdapter {
  readonly environment: PlatformEnvironment;
  readonly capabilities: { ads: boolean; billing: boolean; analytics: boolean };
  rewarded(onStarted: () => void): Promise<ServiceResult>;
  midgame(onStarted: () => void): Promise<ServiceResult>;
  /** 상품 하나를 구매한다. 완료(`completed`)는 플랫폼이 결제를 확인했다는 뜻이다. */
  purchase(product: string): Promise<ServiceResult>;
  /** 사용자가 이미 보유한 상품을 조회한다(재설치·다른 기기에서 복원). */
  entitlements(): Promise<EntitlementResult>;
  track(event: string): void;
  loadingStart?(): void;
  loadingStop?(): void;
  setGameplay?(active: boolean): void;
  listenMute?(listener: (muted: boolean) => void): () => void;
  /**
   * 시스템 뒤로가기를 받는다(앱인토스). 등록하는 동안 호스트의 기본 동작(화면 닫기)이 막히므로,
   * 받는 쪽이 대화창 닫기·일시정지·종료 확인을 처리하고 종료는 `exit()`로 한다. 웹 대상은 없다.
   */
  listenBack?(listener: () => void): () => void;
  /** 게임 화면을 닫는다(앱인토스 미니앱 종료). 웹 대상은 없다(브라우저 탭은 게임이 닫지 않는다). */
  exit?(): Promise<void>;
  /** 호스트가 알려 주는 Safe Area. 현재 값을 바로 한 번 전달하고 바뀔 때마다 다시 부른다. */
  listenSafeArea?(listener: (insets: SafeAreaInsets) => void): () => void;
  destroy?(): void;
}

export class UnavailableAdapter implements PlatformAdapter {
  readonly environment = 'disabled';
  readonly capabilities = { ads: false, billing: false, analytics: false };
  async rewarded(): Promise<ServiceResult> {
    return { status: 'unavailable' };
  }
  async midgame(): Promise<ServiceResult> {
    return { status: 'unavailable' };
  }
  async purchase(): Promise<ServiceResult> {
    return { status: 'unavailable' };
  }
  async entitlements(): Promise<EntitlementResult> {
    return { status: 'unavailable' };
  }
  track() {}
}

export class MockAdapter implements PlatformAdapter {
  readonly environment = 'mock';
  readonly capabilities = { ads: true, billing: true, analytics: true };
  outcome: 'completed' | 'cancelled' | 'error' = 'completed';
  /** Mock 구매로 얻은 상품. 메모리에만 있어 새로고침하면 사라진다. */
  private owned = new Set<string>();
  private async result(): Promise<ServiceResult> {
    const outcome = this.outcome;
    await new Promise((resolve) => setTimeout(resolve, 350));
    return outcome === 'completed'
      ? { status: outcome, mock: true }
      : { status: outcome };
  }
  rewarded(onStarted: () => void) {
    onStarted();
    return this.result();
  }
  midgame(onStarted: () => void) {
    onStarted();
    return this.result();
  }
  async purchase(product: string) {
    const result = await this.result();
    if (result.status === 'completed') this.owned.add(product);
    return result;
  }
  async entitlements(): Promise<EntitlementResult> {
    return { status: 'completed', mock: true, products: [...this.owned] };
  }
  track(event: string) {
    console.info('[Mock analytics]', event);
  }
}

export interface ServiceOptions {
  development: boolean;
  mock: boolean;
  ads: boolean;
  billing: boolean;
  analytics: boolean;
}

export class PlatformServices {
  private busy = false;
  private destroyed = false;
  private gameplay = false;
  private adState: AdState = 'idle';
  private adsRemoved = false;
  consent = false;
  onAdState: (state: AdState) => void = () => {};
  readonly adapter: PlatformAdapter;

  constructor(
    private options: ServiceOptions,
    adapter?: PlatformAdapter,
  ) {
    this.adapter =
      adapter ??
      (options.development && options.mock
        ? new MockAdapter()
        : new UnavailableAdapter());
  }
  get isMock() {
    return this.adapter.environment === 'mock';
  }
  get environment() {
    return this.adapter.environment;
  }
  get adsAvailable() {
    return !this.destroyed && this.options.ads && this.adapter.capabilities.ads;
  }
  get billingAvailable() {
    return (
      !this.destroyed &&
      this.options.billing &&
      this.adapter.capabilities.billing
    );
  }
  /**
   * '광고 제거'를 보유했는지. true면 `midgame()`(강제 광고)을 요청하지 않고 `unavailable`을 돌려준다.
   * 보상형 광고는 사용자가 직접 고르는 것이므로 그대로 둔다. 값은 `RemoveAds`(`removeAds.ts`)가 정한다.
   */
  get adFree() {
    return this.adsRemoved;
  }
  setAdFree(owned: boolean) {
    this.adsRemoved = owned;
  }

  private async request(
    enabled: boolean,
    needsConsent: boolean,
    action: () => Promise<ServiceResult>,
    ad = false,
  ): Promise<ServiceResult> {
    if (this.destroyed || !enabled) return { status: 'unavailable' };
    if (needsConsent && !this.consent) return { status: 'consent-required' };
    if (this.busy) return { status: 'busy' };
    this.busy = true;
    try {
      if (ad) this.setAdState('requesting');
      return await action();
    } catch {
      return { status: 'error' };
    } finally {
      if (ad && !this.destroyed) this.setAdState('idle');
      this.busy = false;
    }
  }
  private setAdState(state: AdState) {
    this.adState = state;
    this.adapter.setGameplay?.(this.gameplay && state === 'idle');
    this.onAdState(state);
  }
  private adStarted = () => {
    if (!this.destroyed) this.setAdState('playing');
  };
  /** Call only after the player explicitly chooses a clearly described reward. */
  rewarded() {
    return this.request(
      this.adsAvailable,
      this.isMock,
      () => this.adapter.rewarded(this.adStarted),
      true,
    );
  }
  /** Call at a natural break, such as the end of a round. Skipped while ads are removed. */
  midgame() {
    return this.request(
      this.adsAvailable && !this.adsRemoved,
      this.isMock,
      () => this.adapter.midgame(this.adStarted),
      true,
    );
  }
  purchase(product: string) {
    return this.request(this.billingAvailable, false, () =>
      this.adapter.purchase(product),
    );
  }
  /** 보유 상품 조회. 다른 요청과 동시에 실행해도 된다(결제 창을 띄우지 않는다). */
  async entitlements(): Promise<EntitlementResult> {
    if (!this.billingAvailable) return { status: 'unavailable' };
    try {
      const result = await this.adapter.entitlements();
      return this.destroyed ? { status: 'unavailable' } : result;
    } catch {
      return { status: 'error' };
    }
  }
  track(event: string): boolean {
    if (
      this.destroyed ||
      !this.options.analytics ||
      !this.adapter.capabilities.analytics ||
      !this.consent
    )
      return false;
    this.adapter.track(event);
    return true;
  }
  loadingStart() {
    if (!this.destroyed) this.adapter.loadingStart?.();
  }
  loadingStop() {
    if (!this.destroyed) this.adapter.loadingStop?.();
  }
  setGameplay(active: boolean) {
    this.gameplay = active;
    if (!this.destroyed)
      this.adapter.setGameplay?.(active && this.adState === 'idle');
  }
  listenMute(listener: (muted: boolean) => void) {
    return this.adapter.listenMute?.(listener) ?? (() => {});
  }
  /** 플랫폼이 시스템 뒤로가기를 넘겨주는지(앱인토스). 이때는 게임이 종료 확인까지 맡는다. */
  get handlesBack() {
    return !this.destroyed && !!this.adapter.listenBack;
  }
  listenBack(listener: () => void) {
    if (this.destroyed) return () => {};
    return this.adapter.listenBack?.(listener) ?? (() => {});
  }
  /** 게임이 스스로 화면을 닫을 수 있는지(앱인토스). 웹 대상은 false. */
  get canExit() {
    return !this.destroyed && !!this.adapter.exit;
  }
  /** 화면을 닫는다. 닫을 수 없는 환경이면 false. 저장은 호출자(`App.exit()`)가 먼저 마친다. */
  async exit(): Promise<boolean> {
    if (!this.canExit) return false;
    await this.adapter.exit!();
    return true;
  }
  listenSafeArea(listener: (insets: SafeAreaInsets) => void) {
    if (this.destroyed) return () => {};
    return this.adapter.listenSafeArea?.(listener) ?? (() => {});
  }
  destroy() {
    this.destroyed = true;
    this.adapter.setGameplay?.(false);
    this.adapter.destroy?.();
    this.onAdState = () => {};
  }
}
