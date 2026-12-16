# Atlas Home 0.2.0

A mobile-first visual home screen and note browser for Obsidian. It uses a custom workspace view, not a special Markdown dashboard. No external services, network requests or additional plugins are required.

## Install or update

1. Extract the install ZIP. Copy `atlas-home` into the vault's `.obsidian/plugins/` directory (or your custom vault config directory).
2. Updating from 0.1.0? Disable Atlas Home, replace only `main.js`, `styles.css` and `manifest.json` inside the existing `atlas-home` folder, and keep `data.json` to preserve your settings, favorites and recents.
3. Restart Obsidian and enable Atlas Home under Settings → Community plugins.
4. Open Atlas Home automatically or run `Atlas Home: Open home` from the Command Palette.

## What's new in 0.2.0

- Mobile navigation now stays at the top instead of underneath Obsidian's native floating toolbar. The scroll area reserves extra bottom clearance (adjustable in settings); native controls remain intact. Desktop navigation can be top or bottom.
- All Notes page; title/path search supports multiple words; note lists load in batches of 80.
- Folder breadcrumbs, pinned folders and individual folder icons/colors (tap the three-dot menu on a folder).
- Note action menu: open, favorite, jump to its containing folder or rename through Obsidian's file manager.
- Sorting by name, creation time or modification time.
- Custom title, accent, list/card layouts, folder column count, corner rounding, compact spacing, and configurable note previews and paths.
- Toggle workspace overview, folders, favorites and recents. Change the number of recent notes.
- Startup page and optional return to last Atlas location. Mobile floating home button supports left/right positioning and configurable bottom clearance.
- Existing favorites and recents are preserved; folder pins and preferences follow folder renames and deletions. Reset settings preserves saved favorites, pins, folder preferences and recents.

## Privacy and data

All data remains local to the vault. Atlas stores configuration and file paths in its plugin data.json. It reads note previews locally; it creates Markdown files when requested and renames notes only when explicitly requested. It does not delete notes or send them to external services.

## Verification and known limitations

JavaScript syntax and the install archive were checked. Browser smoke tests with a mocked Obsidian API passed at 360×800 and 800×1000, including native-toolbar separation, search, folder pinning, settings, renaming, favorite migration and return navigation. Actual Android/iOS/desktop Obsidian runtime testing is still required. The native Obsidian toolbar and editor remain intact; search matches titles/paths, not full note contents. Themes and other plugins may require different bottom clearance. This version is a manual-install release, not listed in the official community plugin directory.

## Uninstall

Disable Atlas Home. Delete its plugin folder if desired; deleting `data.json` removes Atlas-specific settings and favorites but not notes.
