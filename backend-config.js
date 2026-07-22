/* =========================================================================
   BACKEND-CONFIG.JS
   -------------------------------------------------------------------------
   This file controls whether "Add a memory" saves PRIVATELY (just in the
   visitor's own browser — the default, zero-setup behavior) or PUBLICLY,
   so every visitor to your live site can see what anyone uploads.

   Why this file exists at all:
   A plain HTML/CSS/JS site has no server, so there's nowhere shared to
   put an uploaded photo — by default it can only be saved to the
   uploader's own browser (localStorage). To make uploads visible to
   *everyone*, the site needs a small real backend to store the files
   and their captions. Supabase is a free hosted service that gives you
   exactly that (a file bucket + a tiny database) without you needing to
   write or host any server code — you only paste two values below.

   ---------------------------------------------------------------------
   HOW TO TURN ON PUBLIC UPLOADS (~10 minutes, all free):

   1. Go to https://supabase.com → sign up → "New project".

   2. Once it's created, open the SQL editor (left sidebar) and run:

        create table photos (
          id uuid primary key default gen_random_uuid(),
          image_url text not null,
          caption text,
          year text,
          month text,
          favorite boolean default false,
          created_at timestamptz default now()
        );
        alter table photos enable row level security;
        create policy "Public can read photos" on photos
          for select using (true);
        create policy "Public can add photos" on photos
          for insert with check (true);

   3. Go to Storage (left sidebar) → "New bucket" → name it exactly
      scrapbook-photos → toggle "Public bucket" ON → create.

      Then open that bucket → Policies → add a policy allowing public
      INSERT and a policy allowing public SELECT (Supabase's bucket
      policy UI has ready-made templates for "Allow public read access"
      and you can add one for insert the same way).

   4. Go to Project Settings → API. Copy the "Project URL" and the
      "anon public" key into the two fields below.

   5. Set enabled to true. Save this file. Done — "Add a memory" now
      uploads for everyone who visits your live site.

   ---------------------------------------------------------------------
   A NOTE ON MODERATION:
   Once uploads are public, ANYONE who visits your live link can add a
   photo — there's no login. There is intentionally no public "delete"
   button in this setup (letting strangers delete each other's photos
   would be worse). To remove something, open your Supabase project →
   Table Editor → photos, and delete the row (and the file in Storage)
   yourself. If you want to require approval before photos go live,
   the simplest fix is adding an `approved boolean default false` column
   and changing the gallery's fetch query to `.eq('approved', true)`,
   then flipping rows to approved in the Table Editor as you review them.
   ========================================================================= */

const BACKEND = {
  enabled: false, // ← flip to true once steps 1–4 above are done

  supabaseUrl: "https://YOUR-PROJECT-REF.supabase.co",
  supabaseAnonKey: "YOUR-ANON-PUBLIC-KEY",

  bucket: "scrapbook-photos",
  table: "photos"
};
