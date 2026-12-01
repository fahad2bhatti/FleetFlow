/** Jest runs TypeScript tests against the test database (DATABASE_URL_TEST). */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testTimeout: 30000,
  transform: { '^.+\\.ts$': ['ts-jest', { diagnostics: { warnOnly: true }, tsconfig: { experimentalDecorators: true, emitDecoratorMetadata: true, esModuleInterop: true, strict: true, strictPropertyInitialization: false } }] },
};
