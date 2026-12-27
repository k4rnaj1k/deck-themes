# deck-themes

Themes for [ThemeHub](https://github.com/Kaal31/benderthemes), the Decky Loader plugin for the Steam Deck.

## Install

1. In ThemeHub open **Hub → Community**.
2. Add the repository `k4rnaj1k/deck-themes`.
3. Pick a theme, **Install**, then **Use theme**. Updates show up in the same place.

Needs ThemeHub 1.10.12 or newer.

## PSP XMB (console accurate)

![The home menu](previews/psp-xmb.png)
![The options panel](previews/psp-xmb-options.png)

ThemeHub's PSP home, reworked against the real menu of firmware 6.61:

- positions, icon sizes and text lines of the 480 × 272 screen; **Auto** draws them a little smaller, "Console size" fills the Deck
- the 200 ms slide between categories, with the firmware's easing, and 20 rows a second while you hold a direction
- games inside the **Memory Stick**, which opens to the right; a game shows its background in place of its name. The pictures
  get smaller the further they are from the selected one; with "Console size" they stand edge to edge like the real ones
- your Steam **collections** as folders inside the Memory Stick, before the games; **SELECT** (the Deck's ⧉ View button, or △ → Items to
  Show) → Show Folders picks which of them are shown
- games that are only on **another computer** of yours: ✕ streams them from there. **SELECT** → Show Streamable turns them on and off
- games in the console's order: the newest installed first, and playing one does not move it. Programs that are not from Steam have no such date: that of their own files counts, and those without any come last. **SELECT** → **Sort Games** (or Settings → Theme
  Settings) offers Last Played, Name and Play Time too, each in both directions
- **Install** on a game that is not on the Deck stays in the theme: where to (System Storage, Memory Card…), the size, the license
  agreements (nothing is accepted without your press on "Accept"), then Steam downloads it. Steam's own window only appears for what
  the theme has no page for, such as a product key
- games are listed by the date their folder was created, read through Decky; Steam itself keeps no installation date
- △ → **Delete** on an installed Steam game asks like the console ("No" is chosen) and lets Steam uninstall it; a non-Steam game is taken out of Steam's library, its files stay
- **Library** opens a page of covers. First the filters (all, installed, not installed, never played, finished, streamable, non-Steam and
  your collections), then the games: **L1 / R1** or the letters at the right edge jump through them, **□** searches inside the chosen
  filter while you type, **△** opens the game's menu and **SELECT** sorts the page on its own (by date the jumps go by month). Only the
  covers on the screen are drawn, so 600 games scroll like 40
- **L1 / R1** jump by letter, month or hours in the Memory Stick too, depending on how it is sorted
- **SELECT** → **Show Duplicates** off: a game that is in a visible folder of the Memory Stick is not listed below the folders again
- **Network → Downloads**: the running download, the queue and every game with an update (not the finished ones), each with the console's white bar. ✕ opens the
  console's download page (start, pause, cancel); **Update All** queues every update. When Steam stops a download, the reason
  is shown (not enough free disk space, no connection…), in the menu, in the list and when you press ✕ on the game
- **Other plugins**: a Decky plugin with a page of its own can have a row under PlayStation Store, and its downloads are listed in
  Network → Downloads with Steam's. How a plugin joins in is described in [`partners.ts`](themehub/new/src/themes/psp/partners.ts).
  Its pages can also match the menu: `src/themes/psp/look.ts` tells the colour, the wave, the wallpaper and the letters in use.
  Deleting a game that such a plugin added can delete its files too; the question then says which
- **SteamGridDB**: pictures you choose with the SteamGridDB plugin are used first, and △ on a game → Change Artwork opens its page when it
  is installed. Settings → Theme Settings → Artwork → SteamGridDB fills in icons, backgrounds and logos for all your games by itself. That
  needs your own free API key (steamgriddb.com → Preferences → API). The key is stored unencrypted on the Deck and sent only to
  SteamGridDB, with the app ids of your games, or the names of non-Steam ones
- one typeface for every menu, close to the console's in width and size (Latin and Cyrillic)
- backgrounds for newer games too (Steam keeps them at addresses only its own data knows), and pictures cropped around their title and
  characters instead of in the middle
- the soft white glow behind the selected icon, 0.6 s in and 0.6 s out
- **Photo**: screenshots by game, with thumbnails, a full-screen viewer and its control panel (△): zoom, turn, slideshow.
  △ on a screenshot → Publish puts it on your Steam profile, after asking who can see it; published ones carry a cloud
- **Music**: albums and numbered tracks, and the console's player with its control panel (△): shuffle, repeat, crossfade
- **PlayStation Network → PlayStation Store**: the PSP's store page as it looked in 2010, filled with the Steam Store (new releases, top
  sellers, offers, your wishlist, search, prices, screenshots); **What's New** lists the news of the games you
  play; buying opens Steam's own page
  Articles show their headings, lists, pictures and videos (✕ opens the one in view, □ the article in Steam). Prices are those of your
  account's own country, wherever you are; **Settings → System Settings → Store Country** sets another one.
- **PlayStation Network → Account**: a PlayStation-style profile with your picture, Steam level and your achievements as trophies,
  graded by Steam's rarity: gold under 10% of players, silver under 30%, bronze above; all of a game's achievements earn its platinum
  In a game's list the earned ones come first, the most common at the top; □ leaves only those not earned yet, and △ picks one achievement set (the base game, each expansion) when it has several.
- **Few requests to Steam**: rarity, sets, news and artwork addresses are asked for one after the other with pauses, kept for a while,
  and not at all for some time if Steam says it was too much
- **Startup screen**: once after Steam has started, light runs along thin lines past the name "Steam Deck", takes the month's colour
  and opens onto the menu, in the steps and times of the PSP's own start. Drawn and composed for this theme. Any button skips it;
  Settings → Theme Settings → Startup Screen turns it off, and a video picked under Theme Options → Startup video for this skin
  replaces it
- **Video** with the console's list and player, its buttons and its control panel after firmware 6.61: elapsed time and length (and what is
  left), left / right wind back and forward in three speeds, up / down change the speed, □ is Scene Search, △ the control panel with
  Go To, screen mode, frame advance, A-B repeat, help and more
- **Settings** sorted like the console's, each with its value on the right; colours change while you move through them
- **Information** (△ on a game) as the console's own page: play time, last played, size
- **System Information** and **Battery Information** as on the console: software version, nickname, MAC address; charge, hours left
- **L2 / R2** do nothing, as the PSP has no such buttons; Settings → System Settings → L2 / R2 Buttons lets them switch ThemeHub's theme again
- ThemeHub's PSP icons, about 50 pixels wide, are redrawn four times as large with soft edges instead of being stretched
- the options panel (△) on the right third of the screen, in the theme's colour, its first line beside the selected game
- the console's ✕ ○ △ □ in every hint (they are the Deck's A B Y X by position)
- **starting a game** fades to a black screen until the game's window is there, in place of Steam's pages; the black stays under the game, so that none of them shows when it ends. ○ calls the start off and leads back to the home
- **the Steam button** while a game runs asks "Do you want to quit the game?", with the time and the battery at the top right; △ in the question opens Steam's own menu, and
  Settings → System Settings → PS Button brings that menu back for good
- small trailers in the icons, up to a minute and a half long, kept on the Deck (300 MB at most unless you change it). Their beginnings are fetched ahead of time,
  slowly, while the home is open and nothing is downloading; the rest is loaded while you watch and is the first to go when space runs out; Settings → System Settings → Video Cache sets the size, turns the saving or the
  fetching ahead off, and deletes what is saved
- the twelve month colours and the moving sheet of light
- the three-bar battery, which empties from its tip

The console's own icons are not included. ThemeHub downloads its PSP icon pack when you use its built-in PSP theme; this theme
uses that pack when it is installed and drawn icons otherwise. Colour, sounds and layout size follow ThemeHub's PSP settings.

Good to know: music started from the theme's Music column stops when you leave the home screen, and ThemeHub's boot and
game-start animations for the built-in PSP theme do not play with community themes.

## Add another theme

Every theme is one entry in `themehub-catalog.json` and one ZIP in `packages/`, named `<id>-<version>.zip`. Push both to `main` and the
workflow in `.github/workflows/release.yml` checks the ZIP and publishes it as the release ThemeHub downloads. To update a theme,
raise its `version`.

A theme without code only needs a `theme.json` and its files (wallpaper, sounds, music, videos, font, icons) in the ZIP; see ThemeHub's
[theme format](https://github.com/Kaal31/benderthemes/blob/main/docs/THEME-FORMAT.md) and
[repository guide](https://github.com/Kaal31/benderthemes/blob/main/docs/COMMUNITY-REPOSITORIES.md).
`build.mjs` below is for themes with their own `themes/<id>/theme.tsx`.

## Build the PSP theme

Needs Node 22.

```sh
git clone https://github.com/Kaal31/benderthemes && cd benderthemes
git checkout 47299af
cd ../deck-themes && node themehub/source.mjs apply ../benderthemes
cd ../benderthemes && npm ci && node preview/build.mjs
cd ../deck-themes
node build.mjs ../benderthemes   # writes packages/ and the catalog's size and sha256
node test.mjs ../benderthemes    # runs the package in ThemeHub's own loader
```

The sources are in two places:

- `themes/psp-xmb/`: how the theme joins ThemeHub, and the menus over a running game.
- `themehub/new/`: the PSP home itself, as files at their place in ThemeHub's tree. `src/themes/psp/home/Home.tsx` is the menu and
  a good place to start; `useColumns.tsx` is what is in it, `usePositions.ts` where it stands, `useButtons.ts` what the buttons do.
  The full-screen pages (store, profile, players…) are next to that folder, the tests in `themehub/new/tests/`.

`themehub/patches/` holds what changes in ThemeHub's own files, one small patch per file, each with a line saying what it is for.

To change something, edit the ThemeHub checkout, then bring it back with `node themehub/source.mjs save ../benderthemes`.
`source.mjs check` tells whether both are the same.

## Credits

The PSP home is based on ThemeHub's, by Kaal31 and contributors (the files in `themehub/new/src/themes/psp/home/` began as its
`src/themes/Xmb.tsx`); see [its credits](https://github.com/Kaal31/benderthemes/blob/main/CREDITS.md).
The lettering is [Golos Text](https://github.com/googlefonts/golos-text) (SIL Open Font License 1.1).
No Sony firmware files, pictures or sounds are included. PSP and XMB are trademarks of Sony Interactive Entertainment; this is an
unofficial fan project.
