// Commit message rules: Conventional Commits (feat, fix, docs, chore, refactor, test, style, ci, build, perf)
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'subject-case': [0],
    'header-max-length': [2, 'always', 100],
    'body-max-line-length': [0],
  },
}
