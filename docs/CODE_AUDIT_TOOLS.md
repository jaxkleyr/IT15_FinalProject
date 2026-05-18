# Code Audit Tools and How to Run Them

This file lists recommended tools and how to run them locally or in CI to satisfy the code auditing rubric.

1) SonarLint / SonarCloud
- SonarLint is an IDE plugin; SonarCloud or SonarQube runs in CI for centralized reports.
- Recommended: add SonarCloud GitHub Action or SonarScanner in CI.

2) ESLint
- Frontend: `IT15_POS` contains `eslint.config.js`.
- Run: `cd IT15_POS && npx eslint "src/**/*.{js,jsx,ts,tsx}"`.

3) Bandit (Python)
- If you add Python components, run Bandit: `pip install bandit && bandit -r .`.

4) Dependency Audits
- npm: `npm audit` or `npx npm-audit --json`.
- NuGet: use `dotnet list package --vulnerable` (requires tooling) or rely on Dependabot PRs.

5) Static Analyzers for .NET
- Enable Roslyn analyzers and recommended CA rules in the project. Run `dotnet build` to surface warnings.

6) Automated Dependabot (already added):
- See `/.github/dependabot.yml` for scheduled dependency updates.
