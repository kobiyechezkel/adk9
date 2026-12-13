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
-- 6. test entitlements: delete only the rows created for testing
delete from public.courses;                          -- 7. courses
```

Check each count before running the next statement. The foreign keys stay `on delete restrict`, so a step run out of order fails instead of deleting more than intended. Then replace all `MUX_*` values with the production environment's and point the production webhook at the live site.
