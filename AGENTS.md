<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep authorization roles authoritative in `public.user_roles`; `profiles.team_role` is display-only so role changes cannot silently grant privileges.
- Implement internal CRM actions with authenticated TanStack server functions; external webhooks stay in validated `/api/public/*` routes, using the existing Cloud database rather than a second backend.
- Keep webhook signature and key comparison helpers in `src/lib/integrations/webhook-security.ts` with fixed test vectors, so provider authentication stays exact-byte and verifiable.
