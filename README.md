<div align="center">

<img src="docs/icon.png" width="96" alt="PageMap logo">

# PageMap

**Map any site you choose and save every page's source code into one ZIP.**

[![Latest release](https://img.shields.io/github/v/release/AnasRiz911/PageMap?style=for-the-badge&color=FFB4AB)](https://github.com/AnasRiz911/PageMap/releases/latest)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-2B2830?style=for-the-badge)](LICENSE)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-2B2830?style=for-the-badge)

Chrome · Edge · Brave · Firefox

</div>

<p align="center"><img src="docs/dashboard.png" width="760" alt="PageMap dashboard"></p>

## Screenshots
| Popup | Dashboard (dark) | Dashboard (light) |
|---|---|---|
| <img src="docs/screens/popup-dark.png" width="220" alt="Popup"> | <img src="docs/screens/dashboard-dark.png" width="300" alt="Dashboard in dark mode"> | <img src="docs/screens/dashboard-light.png" width="300" alt="Dashboard in light mode"> |

*Taken by the automated test in Chrome. The look follows your light or dark setting, and motion is turned off if you ask your system to reduce it.*

## Contents
[What it does](#what-it-does) · [Install](#install) · [How to use](#how-to-use) · [What is in the ZIP](#what-is-in-the-zip) · [Privacy and safety](#privacy-and-safety) · [FAQ](#faq) · [Developer](#developer) · [Legal](#legal)

## What it does
| | |
|---|---|
| **Opt-in per site** | You turn PageMap on for one site at a time. The browser asks for that site only, and switching it off removes the permission. |
| **Saves as you browse** | Every page load, click, tap and in-page navigation saves the page's raw source and the rendered page, and records the link you followed. |
| **Maps the whole site** | The dashboard follows the links it found (same site only) with limits for pages, depth and delay, and can include CSS and JS files. |
| **One ZIP** | Everything is mirrored by URL path, with a `sitemap.json` and a readable `sitemap.txt`. |

## Install
1. Download `PageMap-vX.Y.Z.zip` from [Releases](https://github.com/AnasRiz911/PageMap/releases/latest) and unzip it.
2. **Chrome, Edge, Brave:** open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and pick the unzipped folder.
3. **Firefox:** open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and pick `manifest.json`. (Firefox 140 or newer; it removes temporary add-ons when it closes.)

## How to use
<img src="docs/popup.png" align="right" width="300" alt="PageMap popup">

1. Open the site and click the PageMap icon.
2. Switch **Map this site** on and accept the permission.
3. Browse. A small badge shows how many pages are saved.
4. Click **Open dashboard and ZIP**. Optionally press **Map site** to follow every link, then **Download ZIP**.

<br clear="right">

## What is in the ZIP
```
example.com/index.html        page source as served
example.com/about/index.html
example.com/css/site.css      CSS and JS files (optional)
rendered/example.com/...      the page after scripts ran (when different)
sitemap.json                  pages, status codes, links and clicks
sitemap.txt                   readable tree
README.txt
```

## Privacy and safety
- No server, account, analytics or ads. Pages stay in your browser until you download or clear them. See [PRIVACY.md](PRIVACY.md).
- PageMap does nothing on sites you have not enabled.
- Links that look like log out, delete, remove or unsubscribe (by address or by link text) are never opened. Mapping follows `robots.txt` and never leaves the site, even through a redirect.
- Saved pages can contain private content from sites you are logged in to. Keep your ZIP files safe.

## Tests
`node test/unit.js` checks file names, robots.txt rules and the ZIP. `test/e2e.js` runs the real extension in Chrome against a small local site; GitHub Actions runs both on every push.

## FAQ
**Is it on the Chrome Web Store?** Not yet. Listing text and images are ready in [`store/`](store/LISTING.md).
**Does it work on phones?** Firefox for Android can run extensions; Chrome on Android cannot.
**Can I copy any site with it?** Only save sites you own or have permission to copy, and respect their terms and copyright.

## Developer
**Anas Rizwan** · [@AnasRiz911](https://github.com/AnasRiz911) · [anasrizz@proton.me](mailto:anasrizz@proton.me)
Bug reports and ideas: [open an issue](https://github.com/AnasRiz911/PageMap/issues/new). Security: [SECURITY.md](SECURITY.md).

## Legal
MIT licence ([LICENSE](LICENSE)). Provided "as is", without warranty. The author is not responsible for how the tool is used. Copyright © 2026 Anas Rizwan.
