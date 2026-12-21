module.exports = {
  rootDir: ".",
  projects: [
    "<rootDir>/jest.unit.config.js",
    "<rootDir>/jest.integration.config.js",
    "<rootDir>/jest.e2e.config.js",
  ],
  coverageDirectory: "<rootDir>/coverage/all",
  collectCoverageFrom: [
    "src/**/*.{ts,js}",
    "!src/**/*.spec.ts",
    "!src/**/index.ts",
  ],
  coverageThreshold: {
    global: {
      statements: 45,
      branches: 30,
      functions: 35,
      lines: 45,
    },
  },
};
