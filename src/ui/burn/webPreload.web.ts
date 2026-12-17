// Web only: start loading CanvasKit and the burn painter at app start, so the
// first burn does not wait for the download.
const CANVASKIT_VERSION = '0.41.0';
const locateFile = (file: string) =>
  `https://cdn.jsdelivr.net/npm/canvaskit-wasm@${CANVASKIT_VERSION}/bin/full/${file}`;

void import('@shopify/react-native-skia/lib/module/web')
  .then((mod) => mod.LoadSkiaWeb({ locateFile }))
  .then(() => import('./BurnPainter'))
  .catch(() => undefined);
