# Stage 9: Implementation Readiness Test

*   **Target:** `docs/designs/sprint-7-payments-draft.md`, lines 349-502 ("Detailed Implementation Plan" to the end)
*   **Context:** `CLAUDE.md`, `.claude/skills/cardcom/SKILL.md`, `docs/cardcom.md`, `docs/decisions.md`, migrations `20261221163248` and `20261221163249`; the codebase at `C:\dev\adk9`
*   **Date:** 2026-12-29
*   **Reviewers:** egm-implementation-readiness (11 Major, 7 Nit), egm-codebase-details (3 Blocker, 11 Major, 10 Nit), egm-style (4 Major, 9 Nit). Each used `implementation-readiness-standard` except the style reviewer, which has no standard. Findings that more than one reviewer raised are merged below and tagged with their sources: IR, CD, ST.

**Verdict: not ready. 3 Blockers, 15 Majors, 13 Nits after merging.** The order of the steps, the behaviour of the database functions and the integration-test list are specific enough to code. The plan fails in two ways:
*   **Security.** The migration as written lets any signed-in student call the service-role functions.
*   **Open decisions.** Several contracts are left for the implementer to decide: the Cardcom request, the error messages, the mapping from results to screens, and four or more files that change but are not in the list.

## 🔴 Blockers (migration: fix before the first `db push`)

### B1. The service-role functions stay executable by `authenticated` (CD)
Item 1 revokes execute only `from public, anon`. Supabase's default privileges grant execute on new `public` functions to `authenticated`, and the repo's pattern for service-role functions (`20261201155047_courses_lessons_videos.sql:218-221`, `apply_video_status`) also revokes from `authenticated`. As written, any student could call `confirm_order_payment` through `/rest/v1/rpc`, pay nothing, and get the course.
**Fix:** revoke `claim_order_check`, `confirm_order_payment`, `mark_order_refunded` and `clear_order_review` from `public, anon, authenticated`, and grant them to `service_role` only. Revoke `create_order` and `set_order_low_profile` from `public, anon`, and grant them to `authenticated`. Add an integration test: a signed-in student calling `confirm_order_payment` is refused.

### B2. No table grants and no `enable row level security` (CD, IR M10)
Every table migration in the repo starts with `revoke all ... from anon, authenticated` and then grants each role exactly what it needs (`20261129140932:87-89`, `20261201155047:229-234`). New tables give `service_role` no privileges unless it is granted (`20261129142738:1-3`). Without grants, `confirmPayment`, the result page, `/account/purchases`, `/admin/orders`, `course_groups` on `/learn` and the test cleanup all fail.
**Fix:**
*   `alter table ... enable row level security` on both tables.
*   `revoke all on public.orders, public.course_groups from anon, authenticated`.
*   `grant select on public.orders, public.course_groups to authenticated`.
*   `grant select, insert, update, delete on public.orders, public.course_groups to service_role`.
*   Give the parameter types of `confirm_order_payment`.

### B3. Deleting users no longer cleans up after tests (CD)
The existing tests delete the auth user and rely on the cascade (`rls.integration.test.ts:73-76, 291-294`). The new `on delete restrict` keys (`orders.user_id`, `orders.course_id`, `entitlements.order_id`) block that cascade. Copying the existing cleanup would leave rows in the production database.
**Fix:** state the cleanup order in item 17:
1.  Delete the entitlements of the test orders.
2.  Delete the orders.
3.  Delete the users.
4.  Delete the lessons and courses.

Write the same steps as SQL in `docs/admin-setup.md`, for the "delete test orders" launch gate and the manual run.

## 🟡 Majors

### M1. The test fake has no `rpc` (IR M1, CD 5)
`src/lib/test-utils/fake-supabase.ts` supports only `from()` and `storage`, but items 6, 10 and 14 must assert RPC calls. **Fix:** use the existing pattern from `src/lib/apply-video-status.test.ts:5-6` and `api/webhooks/mux/route.test.ts:6-7`: `rpc = vi.fn()` inside `vi.mock("@/lib/supabase/admin")`. Name the pattern in the plan.

### M2. The admin actions use `requireAdmin`, but their test expects `NOT_ALLOWED` (IR M7, CD 4)
`src/lib/auth/admin-action.ts:4-6` sets the house rule: `requireAdmin()` guards pages and `isAdmin()` guards actions. **Fix:** each action starts with `if (!(await isAdmin())) return NOT_ALLOWED;`, as in `admin/students/actions.ts:87-88`. Give the return type (`{ ok: true } | Fail`), the Hebrew message for each result, and the `refresh()` call after a successful write.

### M3. The Cardcom request and response contract is open (IR M2, ST 1, CD 16)
*   **Field names.** Choose `DocumentTypeToCreate` or `TypeToCreate`, and `WebHookUrl` or `IndicatorUrl` (the skill marks both pairs as unverified), and say how to switch if test run 1 shows the choice is wrong.
*   **The full body.** `Operation: "ChargeOnly"` and `Language: "he"`. The `Document.Products` line: `Description` = course title, cut to the Cardcom limit; `UnitCost` = amount; `Quantity` 1; the sum equals `Amount`.
*   **Decline codes.** No documented list exists (cardcom.md §6). Ship `DECLINE_CODES` as an empty constant marked **[open]**, so every non-success answer is `unfinished` until test run 2 fills it in.
*   **Which check lives where.** `toOutcome` checks both `ResponseCode` values. `payments.ts` checks `ReturnValue` and the transaction id.
*   **Currency.** `CoinId 1` maps to `'ILS'`. Any other value is passed through as-is, and the database records it as a `mismatch`.

### M4. `getLpResult` returns no `LowProfileId` (IR M3)
`confirm_order_payment` checks `p_low_profile_id`. If the code passes the order's own value, the check does nothing. **Fix:** add `lowProfileId` (Cardcom's echoed value) to the return type of `getLpResult` and pass that.

### M5. `create_order` errors and return shape (IR M4, CD 11)
**Fix:**
*   Name a `raise exception` message for each refusal: `order_course_unavailable` (unpublished or unpriced) and `order_already_has_access`.
*   Give the matching Hebrew copy in `startCheckout`, matched by name like `dbFieldErrors` in `src/lib/admin-content.ts:27-40`.
*   `create_order` returns `table(id uuid, page_url text)`, so the action knows whether to redirect without reading `orders` again.
*   `mark_order_refunded` returns `'refunded' | 'not_paid'`, and `clear_order_review` returns `void`.

### M6. The result page has no mapping from results to its four states (IR M5)
**Fix:** add a table:

| Result | Page state |
|---|---|
| `paid`, `already_paid` | paid |
| `not_paid` | not completed |
| `unfinished`, `confirmPayment` throws, a pending order with no `LowProfileId` | still being confirmed |
| `in_review`, `mismatch`, `conflict` | payment received, under review |
| `refunded` | the order's status, with no learn link |
| `other_terminal` | still being confirmed |
| malformed or foreign id | not found |

Do the same for the messages of the admin action `checkWithCardcom`.

### M7. Cardcom's callback URLs can point at the wrong deploy (IR M6, CD 21)
`siteUrl()` prefers `NEXT_PUBLIC_SITE_URL`, which decision #31 plans to set. If that variable is set for every context, a Deploy Preview sends Cardcom production's webhook URL. Production then answers `other_terminal` with 200, and the preview never confirms the order. **Fix:** build the Cardcom URLs from the request's own host (`x-forwarded-proto` and `host`), not from `siteUrl()`. Netlify serves HTTPS, so these URLs are always public `https`.

### M8. `/admin/students` after the `order_id` filter (IR M8, CD 12)
`loadGrants` lists order rows with a revoke button. After the filter, revoking one changes nothing and shows the wrong message, "הגישה כבר הסתיימה" ("access has already ended"). **Fix:**
*   Rows with an `order_id` show "רכישה" ("purchase") and a link to `/admin/orders`, with no revoke button.
*   `revokeAccess` returns a clear message for such a row.
*   Add `students.ts`, `access-forms.tsx` and `page.tsx` to item 18.
*   State that `grantAccess` refusing while a paid purchase is active is intended.

### M9. The webhook method is unverified (IR M9)
The skill's step-2 sample says GET, while its table says POST. **Fix:** the route exports both `GET` and `POST`, through the same handler. Item 8 tests both.

### M10. The raw-body log conflicts with "never logs" (ST 3, IR M9, CD 24)
**Fix:**
*   Reword line 380 as "`cardcom.ts` never logs ...".
*   The webhook logs the body only while `CARDCOM_LOG_WEBHOOK_BODY=1` is set, only the field names and the status codes, and no values of card or PII fields.
*   `docs/admin-setup.md` states that the flag is never set in the Live context.

### M11. The "already has access" check and the course lookup (CD 9, CD 19)
`startCheckout` gets a slug, but `create_order` takes an id. `getPublishedCourse` returns no id and runs inside `"use cache"`. **Fix:** use `courseWithLessons(slug)` from `src/lib/learn.ts:42-54` (session, returns `id`, `slug`, `title`) and `activeAccess(user.id)` for the "already have access" view. A missing course calls `notFound()`.

### M12. The buyer's identity for the document (CD 10)
`session.ts:18-22` says payments should use `supabase.auth.getUser()`, not the JWT claims. `fullName` can be null. **Fix:** `startCheckout` uses `getUser()`. When `full_name` is empty, `Document.Name` falls back to the email.

### M13. `CourseView` is shared with the admin preview and already shows a dead "buy" label (IR N1, CD 6)
**Fix:**
*   Add an optional `checkoutHref` prop.
*   The public page passes `/checkout/[slug]`. The preview passes nothing, so no button.
*   Replace the dead "רכישת הקורס" ("buy the course") span, and update the "הניסיון בחינם והרכישה יפתחו כאן בקרוב" ("the free trial and purchase open here soon") line.
*   Add `courses/[courseSlug]/page.tsx` to the file list.

### M14. Files the plan changes that are not in the list (CD 13, IR M11)
*   **`admin/admin-sections.ts`:** `/admin/orders` loses `soon`, and the students hint is updated.
*   **`e2e/auth-guard.spec.ts`:** add `/checkout/x`, `/checkout/result` and `/account/purchases` to `GUARDED`, instead of the guest test in `checkout.spec.ts`.
*   **`learn/no-access.tsx`:** the "if you already paid, write to us" copy points to `/checkout/[slug]`.
*   **`checkout.spec.ts`:** the e2e harness has no signed-in student. Move the "another student's order shows not-found" case to the integration test, as an RLS check that student B cannot select student A's order, and drop `checkout.spec.ts`.

### M15. The result page does not check the `order` parameter (CD 14)
A non-uuid makes PostgREST throw (22P02). **Fix:** check it with `UUID` from `src/lib/mux.ts:43`, call `notFound()` otherwise, and call `requireUser` with `` next: `/checkout/result?order=${order}` ``.

### M16. Smaller corrections to item 1 and item 7 (CD 7, CD 8, ST 2)
*   **Item 7:** drop `export const dynamic = "force-dynamic"`. Under `cacheComponents` the Next 16 docs say to remove it, and the Mux route has none.
*   **Item 2:** the type-generation command needs `> src/lib/supabase/database.types.ts`.
*   **Item 1, the "Why":** list the rules the database enforces (price from the course; amount, currency and `LowProfileId` match; one use per transaction id; one entitlement per order; refund scope). State that the response codes and `ReturnValue` are checked in `payments.ts`.

## 🟢 Nits

1.  **The count of new test files.** Five new test files, not four (ST 4, IR N6).
2.  **Env check.** `cardcomEnv(...names)` mirrors `muxEnv` in `src/lib/mux.ts:45-56`. Its error message names the missing variable. `CARDCOM_TERMINAL` is parsed as an integer (CD 15, ST 9).
3.  **Formatting and logging helpers.** Reuse `formatPrice` and `formatDate` (`src/lib/content.ts`) and `logError` (`src/lib/admin-content.ts:42`). Give the Hebrew labels for `pending`/`paid`/`refunded` (CD 17, IR N2).
4.  **Buyer emails and paging.** Reuse `userEmails(service)` from `admin/students/students.ts:25-33` for the emails. Paging is `?page=` (CD 18, IR N3).
5.  **Integration fixture.** "The same transaction id on another terminal" needs a second course in the fixture (IR N4).
6.  **`review_reasons` constraint.** Add a `check` constraint that limits it to the four values (IR N5).
7.  **Admin-client comment.** Update the comment in `src/lib/supabase/admin.ts` next to CLAUDE.md (IR N7).
8.  **A course with the slug `result`.** It could never be checked out. Accept the risk in one line (CD 20).
9.  **Test environment.** The new `server-only` tests start with `// @vitest-environment node` and `vi.mock("server-only")` (CD 22).
10. **Test order.** `pnpm test` also runs the integration tests when keys exist. Push the migration before running them (CD 23).
11. **Wording.** Settle on "Cardcom page (LowProfile)", "every return value except `unfinished`", "true on the first call, false on a repeat call within 10 seconds", and "no horizontal scroll at 360px". Break item 6's run-on sentence into bullets (ST 5-8, 10).
12. **Commands.** `/impeccable craft` for the screens, then `/impeccable polish`. Give the full command `pnpm exec supabase db push --remote --dry-run`. Gloss every Hebrew string the same way (ST 11, 12).
13. **Removing `CARDCOM_API_PASSWORD`.** Give the reason: refunds are done in the dashboard, so no server code needs the password (ST 13).

## Checked and correct
*   **Paths and helpers that exist:** `guard.ts` already guards `/checkout` and `/account`. `UUID`, `siteUrl`, `ButtonLink`, `private.is_admin`, `private.has_course_access`, `public.set_updated_at`, `/terms`, `/privacy`, and decisions #3, #13, #14, #28 and #35 all exist.
*   **Admin screens:** the two-click `RevokeButton` exists, and `/admin/orders` is a stub.
*   **Test setup:** the e2e projects are `mobile-360`, `mobile-390` and `desktop`.
*   **The plan's strengths:** the order of the phases, the specific database function behaviour, the integration-test list, the exact `revokeAccess` filter and the concrete manual run.

*Not checked:* Cardcom's actual field names and methods (outside the codebase), and the per-context value of `NEXT_PUBLIC_SITE_URL` on Netlify.
