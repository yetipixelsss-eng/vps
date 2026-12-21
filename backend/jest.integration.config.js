module.exports = {
  displayName: "integration",
  rootDir: ".",
  testEnvironment: "node",
  testMatch: ["<rootDir>/test/integration/**/*.integration.spec.ts"],
  clearMocks: true,
  restoreMocks: true,
  transform: {
    "^.+\\.tsx?$": ["ts-jest", { tsconfig: "<rootDir>/tsconfig.test.json" }],
  },
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  coverageDirectory: "<rootDir>/coverage/integration",
  collectCoverageFrom: [
    "src/**/*.{ts,js}",
    "!src/**/*.spec.ts",
    "!src/**/index.ts",
  ],
};
