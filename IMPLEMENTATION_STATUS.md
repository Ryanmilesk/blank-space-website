## Ask Talia automatic public screening · disabled release
Implemented: local PII/secret screen, strict production GPT-OSS-20B input/output
checks with fail-closed publication, 3/4-call reservations and actual counters,
founder-only daily exemption, member caps/concurrency, public-summary selector,
authored code/error preview, report/remove and exceptional review without manual
approval/publish controls. Existing private content and old public posts preserved.

202612280001 is installed per Ryan; configured key/free plan remain untouched.
NEW 202612280002_ask_talia_automatic.sql is additive and LOCAL ONLY: no production
migration/activation is authorized. Static/Edge publish disabled, independently
gated by ASK_TALIA_AUTO_ENABLED and missing/inactive v2 SQL. No keys inspected.
Local synthetic tests cover SQL grants/privacy/age/quota/concurrency and mocked
safe/denied/uncertain/malformed/failure paths; Chromium 360/1280 light/dark checks.
Actual provider classifier accuracy, real devices and live authenticated requests
remain unverified. Separate approval for SQL, synthetic safety evaluation and
provider readiness precedes any enable flags. See DEPLOYMENT_GUIDE.md.
