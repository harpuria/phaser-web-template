import { isRecord, type Schema, type Store } from '../core/store';
import type {
  EntitlementResult,
  PlatformServices,
  ServiceResult,
} from './platform';

/** 구매 기록 캐시. 진행 저장(`save`)과 별도 키라 플레이 기록을 초기화해도 남는다. */
export interface Purchases {
  removeAds: boolean;
}
export const purchasesSchema: Schema<Purchases> = {
  version: 1,
  defaults: () => ({ removeAds: false }),
  validate: (v): v is Purchases =>
    isRecord(v) && typeof v.removeAds === 'boolean',
};

/**
 * '광고 제거' 상품 하나의 구매·복원·보유 상태를 관리한다. 보유 중이면 `platform.adFree`가 강제 광고(midgame)를 막는다.
 *
 * - 시작 시 저장된 캐시를 먼저 적용해, 조회가 끝나기 전에 광고가 뜨지 않게 한다.
 * - `restore()`가 플랫폼에서 실제 보유 목록을 받으면(`mock: false`) 캐시보다 우선한다(환불·다른 계정 반영).
 *   조회 실패·미지원이면 캐시를 유지한다(오프라인에서도 산 사람에게 광고를 보이지 않는다).
 * - Mock 구매·조회(`mock: true`)는 이번 세션에만 적용하고 저장하지 않는다.
 * - 캐시는 기기 저장소라 사용자가 고칠 수 있다. 광고 표시 여부에만 쓰고, 화폐나 서버 권한의 근거로 쓰지 않는다.
 */
export class RemoveAds {
  /** 보유 상태가 바뀌면 호출된다(App이 UI 갱신에 연결). */
  onChange = () => {};

  constructor(
    private platform: PlatformServices,
    private store: Store<Purchases>,
    /** 플랫폼에 등록한 상품 id(`gameConfig.services.removeAdsProduct`) */
    readonly product: string,
  ) {
    if (store.data.removeAds) platform.setAdFree(true);
  }

  get owned() {
    return this.platform.adFree;
  }

  /** 사용자가 '광고 제거' 버튼을 눌렀을 때만 호출한다. */
  async buy(): Promise<ServiceResult> {
    const result = await this.platform.purchase(this.product);
    if (result.status === 'completed') this.apply(true, !result.mock);
    return result;
  }

  /** 플랫폼의 보유 목록으로 상태를 맞춘다. 시작 시 App이 한 번 호출한다. */
  async restore(): Promise<EntitlementResult> {
    const result = await this.platform.entitlements();
    if (result.status === 'completed') {
      const owned = result.products.includes(this.product);
      if (!result.mock) this.apply(owned, true);
      else if (owned) this.apply(true, false);
    }
    return result;
  }

  private apply(owned: boolean, persist: boolean) {
    const changed = this.platform.adFree !== owned;
    this.platform.setAdFree(owned);
    if (persist && this.store.data.removeAds !== owned) {
      this.store.update(() => ({ removeAds: owned }));
      // 구매는 즉시 기록한다(브라우저 종료 이벤트는 보장되지 않는다).
      this.store.flush();
    }
    if (changed) this.onChange();
  }
}
