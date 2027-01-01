# Making Kobi an admin

There is no code path for promoting a user. The role column is not updatable by clients (`grant update (full_name)` only), so this is done once by hand, as the database owner.

1. Kobi registers on the site like any student (`/register`).
2. In the Supabase dashboard open **SQL Editor** and run, with Kobi's real email:

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'KOBI_EMAIL_HERE');
```

3. Check that exactly one row changed, then have Kobi sign out and in again. After login he lands on `/admin`.

Never commit the email. Never expose an endpoint that writes `profiles.role`. Any future admin assignment screen must run on the server with the service-role client and check `requireAdmin()` first.

# Mux setup

Lesson videos are hosted on Mux (decision #22, design `docs/designs/lesson-video-pipeline.md`). The account is in Kobi's name.

1. **Environments.** In the Mux dashboard create two environments, `development` and `production`. Local work and previews use development; only the live site uses production.
2. **API token.** In each environment create an access token with **Mux Video: Read and Write**. Put its id and secret in `MUX_TOKEN_ID` and `MUX_TOKEN_SECRET`.
3. **Signing key.** Under Settings → Signing Keys create a key. Put its id in `MUX_SIGNING_KEY_ID`. Mux shows the private key base64-encoded:
   - decode it: `echo "<base64>" | base64 -d > mux.pem`;
   - if the file starts with `BEGIN RSA PRIVATE KEY` (PKCS#1), convert it: `openssl pkcs8 -topk8 -nocrypt -in mux.pem -out mux-pkcs8.pem`;
   - put the PKCS#8 PEM (or its base64) in `MUX_SIGNING_PRIVATE_KEY`. The app refuses a PKCS#1 key and prints the command above. Delete the local `.pem` files afterwards.
4. **Webhook.** Once the site is deployed (#21), add a webhook to `<site>/api/webhooks/mux` in each environment and copy its signing secret into `MUX_WEBHOOK_SECRET`. Until then there is no live delivery: test the route locally with sample payloads signed with the development secret, and rely on the lesson page's refresh-on-load and the "רענון סטטוס" button for status.
5. **Billing alert.** Set a usage or billing alert at **$30/month**. Expected cost is about $2/month (#22); passing $30 means something is wrong or usage changed.
6. **Testing from a phone.** Uploads are accepted only from the site's own origin. When testing from a phone on the local network or through a tunnel, set `MUX_UPLOAD_ORIGINS` to that exact origin (comma-separated for more than one), e.g. `http://192.168.1.5:3000`.
7. **Masters.** Mux can't return the exact original file. Kobi keeps his own edited masters before uploading.

## Switching to production Mux

Development rows point at development Mux assets, which production keys can't play. Before replacing the keys, delete the development data. First, in Dashboard › Storage › `lesson-files`, delete the `lessons/` folder: Supabase blocks deleting Storage objects with SQL, and a row removed first would leave its file behind. Then, as the database owner (SQL Editor), in this order:

```sql
update public.lessons set current_video_id = null;  -- 1. clear the pointer
delete from public.videos;                           -- 2. videos
delete from public.lesson_files;                     -- 3. file rows (their objects are already gone)
delete from public.lesson_bodies;                    -- 4. lesson text
delete from public.lessons;                          -- 5. lessons
-- 6. test orders and entitlements: run "Deleting test orders" (Payments section) first, then delete only the entitlements created for testing
delete from public.courses;                          -- 7. courses
```

Check each count before running the next statement. The foreign keys stay `on delete restrict`, so a step run out of order fails instead of deleting more than intended. Then replace all `MUX_*` values with the production environment's and point the production webhook at the live site.

# Payments (Cardcom)

Design: [sprint-7-payments-draft.md](designs/sprint-7-payments-draft.md). Developer guide: [cardcom.md](cardcom.md). Kobi works from `/admin/orders`; payments open the course by themselves.

## Keys in Netlify

| Variable | Deploy Previews and Branch deploys (and `.env.local`) | Live app (Production) |
|---|---|---|
| `CARDCOM_TERMINAL`, `CARDCOM_API_NAME` | The test company "חברת בדיקות - אלפא דוג" | Kobi's real terminal, only at launch |
| `CARDCOM_LOG_WEBHOOK_BODY` | `1` during the first test payments only, then removed | **Never set** |
| `CARDCOM_LIVE` | **Never set**: only an admin can pay here | `1`, only at launch |
| `CARDCOM_API_PASSWORD` | Remove | Remove |

- The site needs no API password: it only creates payment pages and reads their results. Refunds are done in Cardcom's dashboard (decisions.md #38), so no server code calls an endpoint that needs the password. Delete `CARDCOM_API_PASSWORD` from every context.
- Without `CARDCOM_LIVE=1` only an admin can start a payment. Deploy Previews are public and share the production database, so a stranger paying there with Cardcom's public test card would otherwise get real access to the course.
- Each deploy confirms only orders made on its own terminal (`orders.cardcom_terminal`), so preview test orders never settle with Kobi's keys, and the reverse.
- Never put a real terminal's keys in a preview context, and never put any `CARDCOM_*` value in a `NEXT_PUBLIC_` variable.

## Refunding a payment (Kobi)

1. In Cardcom's dashboard, cancel or refund the transaction, fully or partly. Cardcom returns the money. For a full cancellation Cardcom also issues a credit document; whether a partial refund gets one is not yet confirmed (docs/cardcom.md §6), so check in the dashboard that a credit document exists.
2. At `/admin/orders`, on that order, press "סמן כהוחזר" and press again to confirm. The order becomes "הוחזר" and the access it opened ends. A course opened by hand at `/admin/students` stays open.

A refund in Cardcom's dashboard does not reach the site by itself: until step 2 the student keeps access. A chargeback is handled the same way.

## Orders that need review (Kobi)

An order marked "צריך בדיקה" is listed first, with its reasons:

- **The amount, currency or page did not match.** The course did not open. Compare with the transaction in Cardcom's dashboard; if the money was taken, refund it there or open the course by hand at `/admin/students`.
- **The transaction number already belongs to another order.** The course did not open. Check both orders in Cardcom's dashboard.
- **The student already had access when the payment arrived.** The payment went through; usually a refund in Cardcom is right.
- **Cardcom returned no invoice number.** Check the document in Cardcom's dashboard.
- **The course was not published when the payment arrived** (archived or set back to draft during the payment). The order is paid, but the student sees no lessons until the course is published again. Refund in Cardcom, then "סמן כהוחזר", or publish the course again.
- **Cardcom reported the page paid, but without a transaction number or amount, or for another order.** The course did not open. Find the payment in Cardcom's dashboard by the order id shown on the row; if the money was taken, open the course by hand at `/admin/students` or refund it.

When it is dealt with, press "סמן כטופל". The reasons stay on the order as history.

An order that was still "pending" when it was flagged stays pending after "סמן כטופל", even if you opened the course by hand or refunded in Cardcom: it does not appear at the buyer's `/account/purchases`, the site records no refund on it, and the buyer's result page keeps saying the payment is being checked. Tell the buyer yourself what you did.

## A payment that is still "pending" (Kobi)

Cardcom tells the site about a payment by itself and retries for about a day. A pending order whose payment page is at least 30 minutes old shows "בדיקה מול Cardcom": it asks Cardcom once and opens the course if the payment went through. An old pending order is usually abandoned (the buyer left the payment page), but if a buyer says they paid, press the button before dismissing it: the webhook retries may all have failed. The button does not appear on an order that has review reasons, even after "סמן כטופל": for those, look the payment up in Cardcom's dashboard by the order id shown on the row.

## Resending an invoice (Kobi)

The site cannot tell whether Cardcom's email reached the buyer. The buyer sees the invoice number at `/account/purchases`. To resend it, find the document in Cardcom's dashboard and send it again from there.

## Adding a course's WhatsApp group link (SQL, until decisions.md #14 is answered)

As the database owner (SQL Editor). The link must start with `https://chat.whatsapp.com/`. Students with access see it on the course page in `/learn`.

```sql
insert into public.course_groups (course_id, whatsapp_url)
select id, 'https://chat.whatsapp.com/<invite-code>' from public.courses where slug = '<course-slug>'
on conflict (course_id) do update set whatsapp_url = excluded.whatsapp_url;
```

## Deleting test orders

Orders are tax records, so their foreign keys are `on delete restrict` and a delete has to go in this order. Run it after each manual test run, and once before Kobi's real terminal goes live (a launch gate). `<test terminal>` is the test company's terminal number (`CARDCOM_TERMINAL` in the preview context). Check each count before the next statement.

```sql
-- 1. If the test course is published, unpublish it first (in the admin, or: update public.courses set status = 'draft' where slug = '<test-course-slug>';)
select count(*) from public.orders where cardcom_terminal = <test terminal>;                 -- what will go
delete from public.entitlements
where order_id in (select id from public.orders where cardcom_terminal = <test terminal>);   -- 2. the orders' access
delete from public.orders where cardcom_terminal = <test terminal>;                          -- 3. the orders
-- 4. then, if needed: the test accounts (Dashboard › Authentication) and the test course
```

Never run it with Kobi's real terminal number.
