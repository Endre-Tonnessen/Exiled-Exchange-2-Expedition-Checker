> **Private, unofficial fork.** Built for one player and not distributed. Not affiliated with or endorsed by [Kvan7's Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2), Awakened PoE Trade, or Grinding Gear Games. Please don't report problems with this build upstream.

**Tønna Exiled Exchange 2 v{{VERSION}}**: based on upstream **v{{UPSTREAM_VERSION}}**, built from commit {{SHA}}.

[Go to downloads ↓](#user-content-download)

## Changes

_TODO before publishing: one `###` section per change, with a short explanation and an image where the change is visible (see RELEASING.md, "Writing the notes")._

<details>
<summary><b>Verify the download</b> (SHA-256 checksum, build attestation)</summary>

Put the `.exe` and `SHA256SUMS` in the same folder, then run in PowerShell:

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

</details>

<details>
<summary><b>Security review of this release</b></summary>

_TODO before publishing: two or three sentences on what came in from upstream and what was found, with links to the PRs._

</details>

<details>
<summary><b>Installing and settings</b></summary>

- **Installs beside upstream.** It has its own name, install folder and settings (`%APPDATA%\tonna-exiled-exchange-2`), and never touches an upstream install.
- **Settings start fresh.** To carry over upstream's settings, copy `%APPDATA%\exiled-exchange-2\apt-data\config.json` to the same place under `%APPDATA%\tonna-exiled-exchange-2\` before the first start.
- **Nothing to download on first run.** The OpenCV runtime ships with the app and loads on the first rune scan.
- `latest.yml`, `tonna.yml` and the `.blockmap` are read by the installed app's updater. You don't need to download them.

</details>

{{COMPARE}}

<a name="download"></a>

## Download

**Download from Assets below:** `{{SETUP_EXE}}` to install, or `{{PORTABLE_EXE}}` to run without installing.

> [!WARNING]
> - **Unsigned.** The `.exe` files are not code-signed, so Windows SmartScreen shows a warning on first run.
