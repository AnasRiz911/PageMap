# PageMap

**A browser extension that maps a website and saves every page's source code into one ZIP.**
Turn it on for a site you choose. After that, every click and tap saves the page you are on and records where you went. When you are done, download it all as a ZIP.

## What it does
- **Per-site, opt-in.** PageMap asks for permission for one site at a time and does nothing anywhere else. Turn it off and the permission is removed.
- **Saves as you browse.** Each page load, click, tap and in-page navigation saves the page's raw source (and the rendered page after scripts ran).
- **Maps the whole site.** The dashboard can follow the links it has found, same site only, with limits for pages, depth and delay, and saves those pages too. It can also include the site's CSS and JS files.
- **One ZIP.** Files are mirrored by URL path (`example.com/about/index.html`), plus `sitemap.json` (every page, status code, link and click) and `sitemap.txt` (a tree).
- **Safe by design.** Links that look like log out, delete, remove or unsubscribe are never opened. Everything stays in your browser.

## Install
1. Download `PageMap-vX.Y.Z.zip` from [Releases](https://github.com/AnasRiz911/PageMap/releases/latest) and unzip it.
2. **Chrome, Edge, Brave:** open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick the unzipped folder.
3. **Firefox:** open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and pick `manifest.json` in the folder.

## Use
1. Open the site, click the PageMap icon and switch **Map this site** on (accept the permission).
2. Browse the site. A small badge shows how many pages are saved.
3. Open the dashboard (**Open dashboard and ZIP**), optionally press **Map site** to follow every link, then **Download ZIP**.

## Store listing
Ready-made text, screenshots and a promo tile are in [`store/`](store/LISTING.md). Publishing needs a developer account (Chrome Web Store one-time fee; Firefox and Edge are free), so it has to be submitted by the owner.

## Please use responsibly
Only save sites you own or have permission to copy. Respect each site's terms and copyright. The author is not responsible for how the tool is used.

## Developer
**Anas Rizwan** · [@AnasRiz911](https://github.com/AnasRiz911) · [anasrizz@proton.me](mailto:anasrizz@proton.me)

## Legal
MIT licence ([LICENSE](LICENSE)). See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md). Provided "as is", without warranty. Copyright © 2026 Anas Rizwan.
