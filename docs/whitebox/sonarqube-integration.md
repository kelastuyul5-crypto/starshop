# Phase 7 — SonarQube Cloud Coverage Integration

## 1. What existed before this change

The repository had **no SonarQube configuration and no GitHub Actions workflows**:

- no `sonar-project.properties`
- no `sonar.*` config
- no `.github/` directory
- the working copy is not a git repository, so no remote/branch metadata was available locally

Therefore the previous SonarQube Cloud analysis must have been created through the SonarCloud UI (likely Automatic Analysis). That explains why the dashboard showed no coverage: **SonarQube Cloud Automatic Analysis does not import externally generated coverage reports** such as Vitest's `coverage/lcov.info`.

## 2. What was added

### `sonar-project.properties`

Key settings:

```properties
sonar.sources=src
sonar.tests=src
sonar.test.inclusions=src/**/__tests__/**/*.test.ts,src/**/__tests__/**/*.test.tsx
sonar.javascript.lcov.reportPaths=coverage/lcov.info
```

`coverage/` is already contained in `.gitignore`, so coverage artifacts are not committed. The CI workflow regenerates them before scanning.

### `.github/workflows/sonarqube.yml`

The workflow:

1. checks out the repository with full history,
2. sets up Node 22,
3. runs `npm ci`,
4. runs `npm run test:coverage` (produces `coverage/lcov.info`),
5. verifies that `coverage/lcov.info` exists and contains LCOV records,
6. runs `SonarSource/sonarqube-scan-action@v8` with `SONAR_TOKEN`.

Project metadata (`sonar.projectKey`, `sonar.organization`) is read from `sonar-project.properties`.

No secret values are stored in the repository. `SONAR_TOKEN` must be a GitHub Actions secret.

## 3. Required one-time setup in SonarCloud

Because Automatic Analysis cannot ingest LCOV, the project must be migrated to CI-based analysis:

1. Open the SonarCloud project.
2. Go to **Administration → Analysis Method**.
3. **Disable Automatic Analysis** for the project. Only one analysis method can be active.
4. Confirm the project key and organization key:
   - Project key: shown under **Project Information**.
   - Organization key: shown in the organization settings.
5. Create a SonarCloud token for this project (My Account → Security → Generate token).
6. Update `sonar-project.properties` with the confirmed `sonar.projectKey` and `sonar.organization`.
7. In the GitHub repository, add secret `SONAR_TOKEN` = the generated token.
8. Ensure the workflow runs on the branch that SonarCloud treats as the main branch (`main` in the workflow; adjust if the repository uses another name).
9. Push a commit or run the workflow manually once.
10. Open the SonarCloud project and verify that **Coverage** appears on the overview and on file/line views.

## 4. Local verification (optional)

If `sonar-scanner` is installed locally:

```powershell
npm run test:coverage
sonar-scanner `
  -Dsonar.projectKey=<project-key> `
  -Dsonar.organization=<organization-key> `
  -Dsonar.host.url=https://sonarcloud.io
```

Use a personal SonarCloud token through the `SONAR_TOKEN` environment variable; never commit it.

## 5. Important coverage caveat

The Vitest coverage configuration measures **only the 10 selected modules** documented in `module-audit.md`. SonarQube will therefore show 100% coverage for those files and will not infer coverage for untested files. This is intentional and must not be described as whole-application coverage. Expand `coverage.include` in `vitest.config.ts` as additional modules receive tests.

## 6. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Sonar shows no coverage | Automatic Analysis still enabled, or `coverage/lcov.info` missing | Disable Automatic Analysis; run `npm run test:coverage` before the scan |
| `SONAR_TOKEN` error in CI | Secret not set or expired | Recreate token and update the repository secret |
| `Could not find a default branch` | Shallow checkout | Keep `fetch-depth: 0` in `actions/checkout` |
| Project not found | Wrong project/organization key | Verify `sonar-project.properties` against SonarCloud Project Information |
| Coverage imported but 0% | LCOV paths not matched | Run the scan from the repository root so `coverage/lcov.info` resolves |
