import type { HelperModel } from './helperModels';

type Request = { finish: (choice: HelperModel | null) => void };
let request: Request | null = null;
const listeners = new Set<() => void>();

export function subscribePicker(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export const currentPicker = () => request;

/** All three profile editor entry points share one modal. */
export function chooseProfileModel(): Promise<HelperModel | null> {
  if (request) return Promise.resolve(null);
  return new Promise(resolve => {
    request = {
      finish(choice) {
        request = null;
        listeners.forEach(notify => notify());
        resolve(choice);
      },
    };
    listeners.forEach(notify => notify());
  });
}
