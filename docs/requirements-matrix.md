# Requirements matrix

The prompt supplies 20 numbered sections, not the original 26 chapter titles. The following 26 thematic workstreams map its requirements without claiming to have read the absent PDF.

| #   | Theme                  | Routes/modules        | Entities                         | Tests                    | Status                       |
| --- | ---------------------- | --------------------- | -------------------------------- | ------------------------ | ---------------------------- |
| 1   | Bootstrap              | root scripts          | —                                | tool inspection          | Implemented; install blocked |
| 2   | Visual identity        | web CSS/layout        | —                                | responsive E2E           | Not verified                 |
| 3   | Public website         | public pages          | —                                | E2E                      | Partial                      |
| 4   | Architecture           | web/api/runner/shared | —                                | build                    | Scaffold                     |
| 5   | Registration/login     | auth API              | User,Session                     | auth integration pending | Partial                      |
| 6   | Account lifecycle      | profile/reset         | PasswordResetToken               | pending                  | Partial                      |
| 7   | RBAC/ownership         | API authorization     | Group,Enrollment                 | domain tests             | Partial                      |
| 8   | Curriculum             | courses/topics        | Course,Topic,Skill               | seed checks              | Partial                      |
| 9   | CMS/versioning         | teacher/tasks         | Task,TaskVersion,TestCase        | pending                  | Partial                      |
| 10  | Learner dashboard      | learn/dashboard       | Submission                       | pending                  | Partial                      |
| 11  | Editor/drafts          | learn/tasks           | DraftCode                        | pending                  | Partial                      |
| 12  | Queue/dispatch         | run/submit            | Submission                       | fail-closed tests        | Partial                      |
| 13  | Sandbox                | runner                | TestResult                       | adversarial fixtures     | BLOCKED                      |
| 14  | AI adapter             | hints                 | AIFeedback                       | domain fixtures          | Fallback only                |
| 15  | Hint levels            | hints                 | Hint,HintFeedback                | domain tests             | Partial                      |
| 16  | Adaptive engine        | next-task             | NextTaskRecommendation           | domain tests             | Partial                      |
| 17  | Skills/history         | learn/skills          | UserSkillScore,SkillScoreHistory | domain tests             | Partial                      |
| 18  | Teacher groups         | teacher/groups        | Group                            | pending                  | Partial                      |
| 19  | Analytics/events       | teacher/analytics     | AnalyticsEvent                   | pending                  | Partial                      |
| 20  | CSV/research           | teacher/reports       | ResearchParticipant              | CSV tests                | Partial                      |
| 21  | Administration/audit   | admin                 | AuditLog,SystemSetting           | pending                  | Partial                      |
| 22  | Pre/post assessments   | learn/assessments     | Assessment,AssessmentAttempt     | formula tests            | Partial                      |
| 23  | Database integrity     | prisma                | all models                       | migration pending        | Not verified                 |
| 24  | Security/privacy       | API,docs/security     | consent,tokens                   | domain tests             | Partial                      |
| 25  | Operations/performance | infra                 | —                                | load script              | Not measured                 |
| 26  | QA/reproducibility     | tests,CI,docs         | —                                | unit/E2E                 | Partial                      |

AC-01–AC-15 evidence and exact status are maintained in acceptance-report.md; none may be treated as complete solely because a source module exists.

### Cinematic hero refinement (2026-10-18)

Public homepage visual refinement: procedural depth-tested WebGL2 laptop/orbits/platform/trails, synchronized bounded demo editor, lazy client scene, pause/reduced-motion/fallback, scoped responsive styling. Verification and remaining build/device limitations: [cinematic hero](cinematic-hero.md), [acceptance checkpoint](acceptance-report.md). This UI change does not advance sandbox, database, authentication or live-AI acceptance status.
