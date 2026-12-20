module.exports = {
  testEnvironment: 'node',
  watchman: false,
  testMatch: ['**/__tests__/core/**/*.test.ts'],
  transform: {
    '^.+\\.[jt]sx?$': 'babel-jest',
  },
  // Exercise the same JS wrapper selected by the React Native bundler.
  moduleNameMapper: {
    '^react-native-fast-image$':
      '<rootDir>/node_modules/react-native-fast-image/src/index.tsx',
  },
  transformIgnorePatterns: [
    'node_modules/(?!@material/material-color-utilities/|brotli/|react-native-fast-image/)',
  ],
};
