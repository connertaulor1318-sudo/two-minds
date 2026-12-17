import { useEffect } from 'react';
import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import type { ComponentType } from 'react';
import type { BurnEffectProps } from './types';

// Must match the canvaskit-wasm version that @shopify/react-native-skia uses.
const CANVASKIT_VERSION = '0.41.0';
const locateFile = (file: string) =>
  `https://cdn.jsdelivr.net/npm/canvaskit-wasm@${CANVASKIT_VERSION}/bin/full/${file}`;

/** Web: load CanvasKit from a CDN, then mount the same Skia painter. */
export function BurnEffect(props: BurnEffectProps) {
  useEffect(() => {
    let alive = true;
    void import('@shopify/react-native-skia/lib/module/web').then((mod) => {
      if (alive) void mod.LoadSkiaWeb({ locateFile });
    });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <WithSkiaWeb
      opts={{ locateFile }}
      getComponent={() =>
        import('./BurnPainter') as Promise<{ default: ComponentType<BurnEffectProps> }>
      }
      componentProps={props}
    />
  );
}
