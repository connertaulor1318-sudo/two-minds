import { Alert, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { File, Paths } from 'expo-file-system';
import { getDesktopBridge } from '../state/desktop';

/** Picker results live in cache; keep the selected image in app documents. */
export async function pickProfilePhoto(banner = false) {
  // The desktop app picks a file with the system dialog and copies it to app data.
  const desktop = getDesktopBridge();
  if (desktop?.pickPhoto) {
    try {
      const uri = await desktop.pickPhoto();
      return uri ?? undefined;
    } catch {
      Alert.alert('Photo unavailable', 'Check photo access and free storage, then try again.');
      return;
    }
  }

  try {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: true, aspect: banner ? [3, 1] : [1, 1], quality: 0.75,
    });
    if (result.canceled || !result.assets || result.assets.length === 0) return;
    const uri = result.assets[0].uri;
    // A normal browser has no app documents folder. Keep the picked image uri.
    if (Platform.OS === 'web') return uri;
    const source = new File(uri);
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 46656).toString(36)}`;
    const destination = new File(Paths.document, `profile-${stamp}${source.extension || '.jpg'}`);
    await source.copy(destination);
    return destination.uri;
  } catch {
    Alert.alert('Photo unavailable', 'Check photo access and free storage, then try again.');
  }
}
