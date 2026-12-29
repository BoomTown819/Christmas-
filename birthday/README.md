# Birthday Wishlist

A single-person birthday wishlist. One person makes a list and sends the link; guests claim gifts
in secret with just their name, and the birthday person never sees who claimed what.

- Lives in this folder of the Our Christmas repository and deploys as its own Vercel project
  (Root Directory: `birthday`).
- Shares the Supabase database and name + PIN accounts, with its own `bday_` tables
  (`../supabase/migrations/20261228000000_birthday_wishlists.sql`).
- Env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Optional: `JINA_READER`, `JINA_API_KEY`.
