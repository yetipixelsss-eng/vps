module.exports = {
  displayName: "postgres",
  rootDir: ".",
  testEnvironment: "node",
  testMatch: ["<rootDir>/test/postgres/**/*.postgres.spec.ts"],
  clearMocks: true,
  restoreMocks: true,
  transform: {
    "^.+\\.tsx?$": ["ts-jest", { tsconfig: "<rootDir>/tsconfig.test.json" }],
  },
};
