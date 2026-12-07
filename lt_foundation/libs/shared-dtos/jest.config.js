/** Jest (ts-jest) do @lt/shared-dtos — testes dos DTOs compartilhados. */
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/src"],
  testMatch: ["**/*.spec.ts"],
  moduleNameMapper: {
    "^@lt/shared-dtos$": "<rootDir>/src/index.ts",
  },
  passWithNoTests: true,
};
