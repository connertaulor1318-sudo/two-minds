import type { NativeScrollEvent } from 'react-native';

/** Keep following new speech unless the reader scrolled back. */
export function atLatestLine({ contentOffset, layoutMeasurement, contentSize }: NativeScrollEvent) {
  return contentOffset.y + layoutMeasurement.height >= contentSize.height - 8;
}
