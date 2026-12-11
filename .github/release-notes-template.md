> **Private, unofficial fork.** Built for one player and not distributed. Not affiliated with or endorsed by [Kvan7's Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2), Awakened PoE Trade, or Grinding Gear Games. Please don't report problems with this build upstream.

**Tønna Exiled Exchange 2 v{{VERSION}}**: based on upstream **v{{UPSTREAM_VERSION}}**, built from commit [`{{SHA}}`](https://github.com/{{REPO}}/commit/{{SHA}}).

## Fork changes

_TODO before publishing: list what changed in the fork for this release._

{{COMPARE}}

## Which file

| File | What it is |
|---|---|
| `{{SETUP_EXE}}` | Installer. Updates itself from **this repo only**. |
| `{{PORTABLE_EXE}}` | Portable. No install, no self-update; it only announces new versions. |
| `SHA256SUMS` | Checksums for both `.exe` files. |
| `latest.yml`, `tonna.yml`, `.blockmap` | For the installed app's updater; you don't need them. |

## Verify the download (PowerShell)

Put the `.exe` and `SHA256SUMS` in the same folder, then run:

```powershell
$file = '{{SETUP_EXE}}'   # or '{{PORTABLE_EXE}}'
$want = ((Get-Content .\SHA256SUMS | Where-Object { $_ -like "*$file" }) -split '\s+')[0]
$got  = (Get-FileHash ".\$file" -Algorithm SHA256).Hash
if ($want -and $got -eq $want) { 'OK' } else { 'MISMATCH - do not run it' }
```

PowerShell's `-eq` ignores case, so the uppercase `Get-FileHash` output matches the lowercase sums.

With the GitHub CLI, you can also check that this file was built by this repo's release workflow:

```powershell
gh attestation verify ".\$file" --repo {{REPO}}
```

A matching checksum proves the file is the one that was built. It doesn't prove the build itself is clean.

## Good to know

- **Unsigned.** Windows SmartScreen will warn on first run: **More info → Run anyway**.
- **Installs beside upstream.** It has its own name, install folder and settings (`%APPDATA%\tonna-exiled-exchange-2`). It never touches an upstream install. **Don't run both at once**, because they register the same hotkeys and overlay.
- **Settings start fresh.** To carry over upstream's settings, copy `%APPDATA%\exiled-exchange-2\apt-data\config.json` to the same place under `%APPDATA%\tonna-exiled-exchange-2\` before the first start.
- **Nothing to download on first run.** The OpenCV runtime ships with the app and loads on the first rune scan.
