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

- Publish catalog images through the server-only catalog publication boundary, validating sizes and direct image filenames before issuing temporary links; never grant browser roles direct bucket access, because the bucket may contain non-catalog files.
- Keep legacy catalog tables inaccessible to browser roles; the active gallery uses storage publication, so table metadata is not needed by visitors.
