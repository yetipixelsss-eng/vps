module.exports = {
  displayName: "e2e",
  rootDir: ".",
  testEnvironment: "node",
  testMatch: ["<rootDir>/test/e2e/**/*.e2e-spec.ts"],
  clearMocks: true,
  restoreMocks: true,
  transform: {
    "^.+\\.tsx?$": ["ts-jest", { tsconfig: "<rootDir>/tsconfig.test.json" }],
  },
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  coverageDirectory: "<rootDir>/coverage/e2e",
  collectCoverageFrom: [
    "src/**/*.{ts,js}",
    "!src/**/*.spec.ts",
    "!src/**/index.ts",
  ],
};
