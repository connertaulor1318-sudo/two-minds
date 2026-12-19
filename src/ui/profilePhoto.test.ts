import { Alert } from 'react-native';
import { pickProfilePhoto } from './profilePhoto';

const mockLaunch = jest.fn();
const mockCopy = jest.fn();
const mockFile = jest.fn();

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: (...args: unknown[]) => mockLaunch(...args),
}));

jest.mock('expo-file-system', () => ({
  Paths: { document: 'file:///documents' },
  File: class {
    uri: string;
    extension = '.jpg';
    constructor(...parts: string[]) {
      this.uri = parts.join('/');
      mockFile(...parts);
    }
    copy(destination: { uri: string }) {
      return mockCopy(this.uri, destination.uri);
    }
  },
}));

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test('waits for the copy to finish before returning the saved photo', async () => {
  let finishCopy: () => void = () => {};
  mockCopy.mockReturnValueOnce(new Promise<void>((resolve) => { finishCopy = () => resolve(); }));
  mockLaunch.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///cache/pick.jpg' }] });

  let settled = false;
  const pending = pickProfilePhoto().then((uri) => {
    settled = true;
    return uri;
  });
  await Promise.resolve();
  await Promise.resolve();
  expect(settled).toBe(false);
  expect(mockCopy).toHaveBeenCalledWith('file:///cache/pick.jpg', expect.stringContaining('file:///documents/profile-'));
  finishCopy();
  const uri = await pending;
  expect(uri).toMatch(/^file:\/\/\/documents\/profile-\d+-[a-z0-9]+\.jpg$/);
});

test('returns nothing when the picker is cancelled', async () => {
  mockLaunch.mockResolvedValueOnce({ canceled: true, assets: [] });
  expect(await pickProfilePhoto(true)).toBeUndefined();
  expect(mockCopy).not.toHaveBeenCalled();
});

test('shows a plain alert and returns nothing when the copy fails', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockLaunch.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///cache/pick.jpg' }] });
  mockCopy.mockRejectedValueOnce(new Error('disk full'));
  expect(await pickProfilePhoto()).toBeUndefined();
  expect(alert).toHaveBeenCalledWith('Photo unavailable', expect.any(String));
});
