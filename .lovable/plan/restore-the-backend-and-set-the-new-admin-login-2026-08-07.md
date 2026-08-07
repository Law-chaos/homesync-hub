# Restore the backend and set the new admin login

Your backend is currently empty — every table and every account (including the old admin) is gone, which is why the app can't load or sign anyone in. The app's code is intact, so the database can be rebuilt exactly as the app expects.

## What will be done

1. **Rebuild the database** — recreate all tables the app uses: profiles, user roles, residences, complaints, payments, notices, visitors, amenities, bookings.
2. **Restore access rules** — each table gets the same permission rules as before: residents only see their own data, the admin sees everything.
3. **Restore the sign-up behaviour** — anyone who registers becomes a resident with "pending" status until the admin approves them. No one can self-promote to admin.
4. **Create the new admin account** with the credentials you gave: parthan2628@gmail.com / Kannan@4626, already approved and marked as admin. The password is stored securely (hashed) by the auth system, never in plain text.
5. **Verify** the account can sign in and reach the approvals page.

## Notes

- Nothing else changes — all pages, modules, styling and animations stay exactly as they are.
- The previous admin address (plakshmimenonlachu@gmail.com) will not be recreated; only the new one.
- The app will start with no residents, complaints, payments or notices; those get created through the app.

## Technical detail

- One migration recreates the schema from `src/integrations/supabase/types.ts`: the `app_role`/`approval_status` enums, the nine tables with their columns and defaults, `GRANT`s for `authenticated`/`service_role`, RLS enabled with `auth.uid()`-scoped policies plus admin-wide access via the `has_role` security-definer function, `updated_at` triggers, and the `handle_new_user()` trigger that inserts a pending resident profile.
- The admin user is created through the Auth Admin API (email confirmed), then its `user_roles` row is set to `admin` and its profile to `approved`.
