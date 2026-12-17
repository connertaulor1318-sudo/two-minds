// Web stub for react-native/Libraries/Image/AssetRegistry.
// React Native Skia only calls this for bundled image assets. This app never
// draws images with Skia, so the call is not expected.
module.exports = {
  getAssetByID() {
    throw new Error('AssetRegistry is not supported on web.');
  },
};
