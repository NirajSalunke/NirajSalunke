# GitHub profile generator

The root README and its SVGs are generated. Edit [profile.json](data/profile.json) for profile content or the [README template](templates/README.md) for layout. The card renderer, colors, typography, and animations are adapted from [Ilham Ramadhan's profile generator](https://github.com/ilramdhan/ilramdhan/tree/3975ef6/profile).

## Build locally

```sh
cd profile
npm ci
npm run generate -- --offline
npm test
```

`npm run generate -- --public` refreshes the public GitHub snapshot and fills any missing Skill Icons. `--offline` uses the checked-in snapshot, icons, and fonts. To refresh just one set of SVG files without rewriting the README, run `npm run generate -- --offline --only=project-`.

## Data and refresh

- The [GitHub Actions workflow](../.github/workflows/profile.yml) refreshes daily, after generator changes on `main`, and on manual dispatch. It uses the repository's Actions token to read public data and commit generated changes.
- The snapshot contains the visible GitHub contribution calendar, repository totals, and public pull requests. Public-mode language shares use each non-fork repo's primary language. With an authenticated local GraphQL run, the primary language card can use commit-weighted shares.
- The orange card uses GitHub contribution rhythm when no WakaTime profile is configured. Add `wakatime.user` and `wakatime.url` to the profile for the original editor-time view, and use an authenticated local refresh to collect it.
- The detailed stats, snake, and 31-day graph are generated from the same snapshot and need no companion repositories.
- SVGs are self-contained and use reduced-motion styles. Click targets are placed around the images in the root README so they work on GitHub.
