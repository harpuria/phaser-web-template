/** 배포 대상. 빌드마다 하나를 고르며, 대상별 SDK 코드는 다른 대상의 번들에 들어가지 않는다. */
export const platformTargets = [
  'crazygames',
  'appsintoss',
  'standalone',
] as const;
export type PlatformTarget = (typeof platformTargets)[number];

function isPlatformTarget(value: unknown): value is PlatformTarget {
  return (platformTargets as readonly unknown[]).includes(value);
}

/**
 * Validate both environment configuration and explicit platform build modes.
 * `requireExplicit` is set for production builds so a deploy never silently picks a host.
 */
export function resolvePlatformTarget(
  value: unknown,
  mode?: string,
  requireExplicit = false,
): PlatformTarget {
  if (value !== undefined && !isPlatformTarget(value)) {
    throw new Error(
      'VITE_PLATFORM must be "crazygames", "appsintoss" or "standalone"',
    );
  }
  const explicit = isPlatformTarget(mode) ? mode : undefined;
  if (explicit && value !== undefined && value !== explicit) {
    throw new Error(`VITE_PLATFORM=${value} conflicts with --mode ${explicit}`);
  }
  if (requireExplicit && !explicit && value === undefined) {
    throw new Error(
      'Choose a deployment target: npm run build:crazygames, npm run build:appsintoss or npm run build:standalone (or set VITE_PLATFORM)',
    );
  }
  return explicit ?? value ?? 'crazygames';
}
