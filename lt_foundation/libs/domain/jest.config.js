/** Jest (ts-jest) do @lt/domain — testes unitários de domínio puro. */
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/src"],
  testMatch: ["**/*.spec.ts"],
  moduleNameMapper: {
    "^@lt/domain$": "<rootDir>/src/index.ts",
  },
  passWithNoTests: true,
};
