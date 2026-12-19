import type { NativeScrollEvent } from 'react-native';
import { atLatestLine } from './chatScroll';

test('follow speech at the bottom, but not while reading older lines', () => {
  const follow = (y: number, height = 400) => atLatestLine({
    contentOffset: { y }, layoutMeasurement: { height: 100 }, contentSize: { height },
  } as NativeScrollEvent);
  expect(follow(0, 60)).toBe(true);
  expect(follow(300)).toBe(true);
  expect(follow(120)).toBe(false);
  expect(follow(299)).toBe(true);
});
