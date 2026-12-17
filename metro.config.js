const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// React Native Skia imports react-native/Libraries/Image/AssetRegistry on web,
// but React Native 0.88 moved that file. The app never loads images in Skia,
// so a small stub is enough and keeps the web bundle working.
const assetRegistryStub = path.resolve(__dirname, 'shims/AssetRegistry.js');
const defaultResolve = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && moduleName === 'react-native/Libraries/Image/AssetRegistry') {
    return { type: 'sourceFile', filePath: assetRegistryStub };
  }
  if (defaultResolve) {
    return defaultResolve(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
