# Changelog

## 0.1.3
- New look: Material 3 Expressive, with rounded shapes, springy motion, a switch that swells, ripples, counting numbers and a wavy progress line. Follows your light or dark setting and respects "reduce motion".
- Fixed: turning a site off did not stop tabs that were already open from saving pages until they were reloaded.
- Fixed: the switch could say On after the browser had removed PageMap's access to the site. It now checks, and says so.
- Fixed: mapping a site without access made every page fail; it now explains what to do first.
- Shows "storage is full" on the page badge instead of failing silently; asks the browser for unlimited storage.

## 0.1.2
- Fixed: choosing another site in the dashboard dropdown would snap back to the first site, and the dropdown closed by itself. Your choice now stays, and the list is only rebuilt when a site is added or removed.
- Fixed: the dashboard slowed down or froze on large sites because it reloaded every saved page every few seconds. It now refreshes when something is saved, reads only page details, and shows at most 500 rows (all pages are still in the ZIP).
- The test suite now covers the dropdown, using a real Chrome run.

## 0.1.1
- Fixed: an address with an encoded `../` could put a file outside its folder when the ZIP was unpacked. File names are now cleaned.
- Fixed: two addresses that map to one file name (such as `/a` and `/a/`) overwrote each other in the ZIP.
- Mapping the whole site now follows robots.txt, checks the link text for words like "delete", and never follows a redirect to another site.
- Fixed: the on/off switch could fail in Firefox because permission was asked too late.
- Fixed: page edits that kept the same length were not saved again, and a save requested during another save was dropped.
- Dashboard list no longer jumps back to the top while you scroll; pages are drawn without parsing HTML.
- Friendlier errors when a ZIP is too large; Firefox 140+ data-collection setting added.
- Added automated tests, including a real Chrome run.

## 0.1.0
- First version. Turn PageMap on for a site from the toolbar popup (asks for permission for that site only).
- Every click, tap, page load and in-page navigation saves the page source and records the link or click.
- Dashboard: map the whole site by following links (same site only, with depth, page limit and delay), then download everything as one ZIP with a sitemap.
