const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const exampleModules = path.join(rootDir, 'example', 'node_modules');

module.exports = {
  rootDir,
  testEnvironment: 'jsdom',
  resolver: path.join(__dirname, 'jest-resolver.js'),
  testMatch: ['<rootDir>/src/**/*sandbox*.test.js'],
  transform: {
    '^.+\\.[jt]sx?$': [path.join(exampleModules, 'babel-jest'), { presets: [[path.join(exampleModules, 'babel-preset-react-app'), { runtime: 'automatic' }]] }]
  },
  moduleNameMapper: {
    '\\.(css|scss)$': path.join(exampleModules, 'identity-obj-proxy')
  }
};
