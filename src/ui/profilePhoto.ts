import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { File, Paths } from 'expo-file-system';

/** Picker results live in cache; keep the selected image in app documents. */
export async function pickProfilePhoto(banner = false) {
  try {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: true, aspect: banner ? [3, 1] : [1, 1], quality: 0.75,
    });
    if (result.canceled || !result.assets || result.assets.length === 0) return;
    const source = new File(result.assets[0].uri);
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 46656).toString(36)}`;
    const destination = new File(Paths.document, `profile-${stamp}${source.extension || '.jpg'}`);
    await source.copy(destination);
    return destination.uri;
  } catch {
    Alert.alert('Photo unavailable', 'Check photo access and free storage, then try again.');
  }
}
