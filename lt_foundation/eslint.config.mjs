// @ts-check
// Config flat do ESLint 9 para o monorepo (api/libs em TS; web em Angular).
// Prettier é a autoridade de formatação — eslint-config-prettier desliga regras de estilo.
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import angular from "angular-eslint";
import prettier from "eslint-config-prettier";

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/node_modules/**",
      "**/.nx/**",
      "**/.angular/**",
      "**/coverage/**",
      "**/*.generated.ts",
      "**/prisma/migrations/**",
    ],
  },

  // TypeScript — todos os projetos (api, libs, web .ts)
  //
  // Baseline para código legado adotando lint: regras de correção como erro,
  // débito estilístico como `warn` (visível, não bloqueia o gate). Aperte estas
  // regras para `error` conforme o código for saneado.
  {
    files: ["**/*.ts"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
    },
  },

  // Angular (apps/web) — regras de componentes/diretivas + templates inline.
  // Sem imposição de prefixo de seletor: o projeto não usa `app` e forçar isso
  // quebraria os templates existentes. Defina um prefixo oficial quando a equipe decidir.
  {
    files: ["apps/web/**/*.ts"],
    extends: [...angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
  },

  // Angular — templates HTML. templateRecommended como erro; acessibilidade como
  // warn por ora (WCAG 2.1 AA é requisito — TODO subir para error após sanear os
  // templates legados). Ver 11_FRONTEND nas specs.
  {
    files: ["apps/web/**/*.html"],
    extends: [
      ...angular.configs.templateRecommended,
      ...angular.configs.templateAccessibility,
    ],
    rules: {
      // `x != null` é o idioma seguro para "nulo OU indefinido" (coerente com
      // ausência ≠ zero). Permitir preserva a semântica; exigir `!==` a quebraria.
      "@angular-eslint/template/eqeqeq": [
        "error",
        { allowNullOrUndefined: true },
      ],
      "@angular-eslint/template/label-has-associated-control": "warn",
      "@angular-eslint/template/click-events-have-key-events": "warn",
      "@angular-eslint/template/interactive-supports-focus": "warn",
      "@angular-eslint/template/alt-text": "warn",
      "@angular-eslint/template/elements-content": "warn",
      "@angular-eslint/template/valid-aria": "warn",
    },
  },

  // Desliga regras de formatação que conflitam com o Prettier (sempre por último).
  prettier,
);
