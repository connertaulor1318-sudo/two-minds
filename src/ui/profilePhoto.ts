import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { File, Paths } from 'expo-file-system';

/** Picker results live in cache; keep the selected image in app documents. */
export async function pickProfilePhoto(banner = false) {
  try {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: true, aspect: banner ? [3, 1] : [1, 1], quality: 0.75,
    });
    if (result.canceled) return;
    const source = new File(result.assets[0].uri);
    const destination = new File(Paths.document, `profile-${Date.now()}${source.extension || '.jpg'}`);
    source.copy(destination);
    return destination.uri;
  } catch {
    Alert.alert('Photo unavailable', 'Check photo access and free storage, then try again.');
  }
}
