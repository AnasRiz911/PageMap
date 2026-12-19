# Store listing text for PageMap

Use this when submitting to the Chrome Web Store, Microsoft Edge Add-ons and Firefox Add-ons (AMO).

**Name:** PageMap
**Category:** Developer Tools
**Short description (132 chars max):** Turn it on for a site, browse, and PageMap saves every page's source and maps the site. Download it all as one ZIP.
**Developer:** Anas Rizwan · anasrizz@proton.me
**Homepage / support:** https://github.com/AnasRiz911/PageMap
**Privacy policy URL:** https://github.com/AnasRiz911/PageMap/blob/main/PRIVACY.md
**Package:** `PageMap-vX.Y.Z.zip` from GitHub Releases (a ready-to-upload ZIP with manifest.json at the top level)

## Detailed description
PageMap saves the source code of the websites you browse, only on sites you choose.

Turn it on for a site from the toolbar icon. The browser asks permission for that one site. From then on every page load, click and tap saves the page's raw source and the rendered page, and records which link you followed. A small badge shows how many pages are saved.

Open the dashboard to map the whole site: PageMap follows the links it found (same site only, with your limits for pages, depth and delay) and can include the CSS and JS files. Then download everything as one ZIP with a sitemap (sitemap.json and a readable sitemap.txt tree).

Privacy first: nothing leaves your browser, there is no account, no analytics, and PageMap does nothing on sites you have not enabled. Links such as log out, delete or unsubscribe are never opened.

Use it for your own sites, backups, audits and sites you have permission to copy.

## Single purpose
Save the source code of web pages the user visits on sites they enable, and export them as a ZIP.

## Permission justifications
- **storage:** remembers which sites you enabled.
- **scripting:** adds the page-saving script to the sites you enable.
- **activeTab:** reads the address of the current tab to show the right site in the popup.
- **Optional site access (http/https):** requested for one site at a time, only when you switch PageMap on for it, and removed when you switch it off. Used to save that site's pages.
- **Remote code:** none. All code is inside the package.

## Notes for reviewers
No account is needed. To test: open any site, click the icon, turn on "Map this site", accept the permission, click around, then open the dashboard and press Download ZIP.
