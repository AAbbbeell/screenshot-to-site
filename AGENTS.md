<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Store rules (stock checks, order placement, status changes, role changes, stats) live in Postgres SECURITY DEFINER functions with RLS on every table; the UI never writes orders or roles directly. Why: permissions must hold even if someone bypasses the UI.
- Roles live only in `user_roles`; check them with `is_staff` / `is_super_admin` / `get_my_role`. The first account to sign up becomes Super Admin. Why: prevents self-promotion through profile edits.
- Public catalog reads go through `src/lib/catalog.functions.ts` (publishable-key server functions) so shop pages render on the server; signed-in pages use the browser client under `_authenticated/`. Why: SEO for the storefront, RLS for private data.
- Account create/deactivate/delete uses `src/lib/admin-users.functions.ts`, which verifies Super Admin before using the service client. Why: those actions need admin auth access.
- Product photos go to the private `product-images` bucket and are stored as long-lived signed links, because public buckets are blocked in this workspace.
- Pure pricing/delivery/status-transition rules are mirrored in `src/lib/commerce.ts` and tested in `commerce.test.ts`; keep them in sync with the database functions.
