// Karma do @lt/web. Defaults do Angular + duas diferenças intencionais:
// - failOnEmptyTestSuite: false  → não reprova enquanto não houver specs (o Karma 6.4
//   reprova suíte vazia por padrão; equivalente ao --passWithNoTests do Jest).
// - ChromeHeadless                → execução headless, adequada a CI e ao gate.
module.exports = function (config) {
  config.set({
    basePath: "",
    frameworks: ["jasmine", "@angular-devkit/build-angular"],
    plugins: [
      require("karma-jasmine"),
      require("karma-chrome-launcher"),
      require("karma-jasmine-html-reporter"),
      require("karma-coverage"),
      require("@angular-devkit/build-angular/plugins/karma"),
    ],
    client: {
      jasmine: {},
      clearContext: false,
    },
    jasmineHtmlReporter: {
      suppressAll: true,
    },
    coverageReporter: {
      dir: require("path").join(__dirname, "./coverage"),
      subdir: ".",
      reporters: [{ type: "html" }, { type: "text-summary" }],
    },
    reporters: ["progress", "kjhtml"],
    browsers: ["ChromeHeadless"],
    restartOnFileChange: true,
    failOnEmptyTestSuite: false,
  });
};
