# Atlas Home 0.4.0

A mobile-first visual home screen and file browser for Obsidian. It uses a custom workspace view, not a special Markdown dashboard. No external services, network requests or additional plugins are required.

## Install or update

**BRAT:** Add `waan271828/Atlas-Home` using BRAT or update the existing installation. GitHub releases include the three required plugin files.

1. Extract the install ZIP (or create an `atlas-home` folder and place `main.js`, `styles.css` and `manifest.json` inside). Copy `atlas-home` into the vault's `.obsidian/plugins/` directory (or your custom vault config directory).
2. Updating from 0.1.0 or 0.2.0? Disable Atlas Home, replace only `main.js`, `styles.css` and `manifest.json` inside the existing `atlas-home` folder, and keep `data.json` to preserve your settings, favorites and recents.
3. Restart Obsidian and enable Atlas Home under Settings → Community plugins.
4. Open Atlas Home automatically or run `Atlas Home: Open home` from the Command Palette.

## What's new in 0.4.0

- The homepage, folders, search, recents and favorites now include every file indexed by Obsidian, not only Markdown. Non-note files show their extension and a type-specific icon. Hidden vault configuration and trash are excluded.
- The All files homepage section can be hidden in settings. Files are loaded in batches of 80.
- New file menu: Markdown, Canvas, plain text, CSV, JSON, custom text extensions, folders and device file imports. Import copies files into the selected folder without overwriting existing files. Native file viewing/editing depends on the installed Obsidian version and compatible plugins.
- Settings → File management → Confirm file deletion can be turned off for files. Folders still require confirmation. All deletions continue to use recoverable vault trash.
- File actions preserve extensions when renaming and support long-press where the host provides a context menu.

## What's new in 0.3.0

- Folder three-dot menu: open, rename, move, create subfolder, pin, choose icon/color, and move to trash. Long-press/context menu is also supported where the host delivers a context-menu event.
- Create folders directly from the file browser. Note actions also include move to trash.
- Trash actions require confirmation and use the vault's hidden `.trash` folder rather than permanent deletion. The entire contents of a folder move with it.
- Atlas pages and nested folders now use Obsidian workspace view states with native history enabled. Back/Forward should restore earlier destinations, including Home; a header Back button provides direct fallback. Native Android gesture handling depends on the installed Obsidian version and needs verification on an actual device.
- Short directional page transitions, button feedback, current page headings, adjustable home section order, and switches for animations, note counts and quick creation. System reduced-motion preference is respected.
- Command Palette: Atlas Home: Search notes.

## Changes in 0.2.0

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

All data remains local to the vault. Atlas stores configuration and file paths in its plugin data.json. It reads note previews locally; it creates or imports files when requested and renames files only when explicitly requested. It moves files or folders only on request to vault trash, with optional confirmation for files and mandatory confirmation for folders. It never permanently deletes items or sends them to external services.

## Verification and known limitations

JavaScript syntax and archive integrity are checked. The dependency-free simulated API test (`node tests/navigation.test.js`) verifies history, rename/move/create, cancellation/confirmation of trash, and root-folder protection. The Playwright browser suite is included. The real Android file picker and gesture behavior require physical device testing. Actual Obsidian Android/iOS/desktop testing remains necessary, in particular physical Back gesture handling. Native Obsidian controls and editor remain intact; search matches titles/paths, not full note contents. BRAT and manual installation supported; not listed in the official community plugin directory.

## Uninstall

Disable Atlas Home. Delete its plugin folder if desired; deleting `data.json` removes Atlas-specific settings and favorites but not notes.
