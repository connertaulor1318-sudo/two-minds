import { dismissToast, getToast, showToast, subscribeToast } from './toast';

describe('toast store', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    dismissToast();
  });
  afterEach(() => {
    dismissToast();
    jest.useRealTimers();
  });

  it('shows a message and clears it when its time runs out', () => {
    showToast('Saved', 'success', 1000);
    expect(getToast()?.message).toBe('Saved');
    expect(getToast()?.tone).toBe('success');
    jest.advanceTimersByTime(999);
    expect(getToast()).not.toBeNull();
    jest.advanceTimersByTime(1);
    expect(getToast()).toBeNull();
  });

  it('replaces the current message and restarts the timer', () => {
    showToast('First', 'info', 1000);
    jest.advanceTimersByTime(800);
    showToast('Second', 'danger', 1000);
    jest.advanceTimersByTime(999);
    expect(getToast()?.message).toBe('Second');
    jest.advanceTimersByTime(1);
    expect(getToast()).toBeNull();
  });

  it('tells subscribers when the message changes', () => {
    const seen: (string | null)[] = [];
    const stop = subscribeToast(() => seen.push(getToast()?.message ?? null));
    showToast('Hello', 'info', 1000);
    dismissToast();
    stop();
    expect(seen).toEqual(['Hello', null]);
  });
});
