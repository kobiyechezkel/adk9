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
