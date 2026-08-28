module.exports = {
  testEnvironment: 'node',
  watchman: false,
  testMatch: ['**/__tests__/core/**/*.test.ts'],
  transform: {
    '^.+\\.[jt]sx?$': 'babel-jest',
  },
};
