# Changelog

Changes to the shadcn UI for NPMplus, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Each release names the NPMplus version it is built on.

## Unreleased

Built on NPMplus `2026-12-09-r2`.

### Added

- New sign-in page with a dark theme, including two-factor codes and OIDC.
- New layout: sidebar menu, language and theme buttons, and a slide-out menu on phones. Pages that are not ready yet say so.
- New Proxy Hosts list: search, sorting, groups, status with the nginx error, enable, disable, delete and help.
- New proxy host popup for adding, editing and cloning, with a warning before unsaved changes are lost. Like Cloudflare's, it is one scrolling form: the main fields at the top, then an "Additional settings" line that folds open to cards for Options, TLS, Custom Locations and Advanced. Each card says "Using defaults" or how many settings were changed, opens by itself when it has changes or an error. As in Cloudflare, the title and form sit in an inner box, with Cancel on the left and "Save changes" on the right below it.
- Behind a popup the page fades to light grey, or near black in dark mode, without blurring, as on Cloudflare.
- Cloudflare-style look in the dark theme: its colours, button and field sizes, table spacing, menus and a footer bar.
- The Proxy Hosts list shows when each host was created.
- A short line under the Proxy Hosts title says what the page is for.
- The Proxy Hosts table says how many hosts you have in a dark band at its top, with the "Showing" line in a matching band at the bottom, like Cloudflare.
- Tick boxes in the Proxy Hosts table: tick several hosts, or all of them, then enable, disable or delete them together. Delete asks once. On phones, hosts are still changed one at a time.
- Display options above the Proxy Hosts table show or hide the Destination, TLS, Access, Status and Created columns. This browser remembers the choice, and the button turns red while a column is hidden.
- Quick search: the box at the top of the sidebar, or Ctrl+K (⌘K on a Mac), finds any page, or a proxy host by its domain or destination, and can start adding a proxy host. It only offers what you are allowed to open.
- On desktop the sidebar folds down to icons with the button at its bottom, like Cloudflare, and remembers the choice. Pointing at the folded sidebar, or tabbing into it, widens it over the page with names and the Hosts pages, like Cloudflare, and it folds again when you move away. The button pins it open. On a touchscreen, tapping Hosts in the folded sidebar widens it to show the Hosts pages, and a tap on the page folds it again.
- Folding and unfolding the sidebar moves like Cloudflare's: the sidebar changes at once while the page beside it slides over a quarter of a second, and the search box fades to a plain icon. Like Cloudflare, it still moves when the system asks for reduced motion.
- The Hosts group in the sidebar slides open and closed, and its arrow turns, like Cloudflare's groups.
- New Redirection Hosts page, built like Proxy Hosts: search, groups, status with the nginx error, tick boxes, display options, enable, disable, delete and help.
- New redirection host popup for adding and editing, with the same fields as before and the same saved data, except one fix: a new host left on "keep" really keeps the visitor's scheme. The original saves "auto", which sends visitors to an `auto://` address, and opening and saving such a host here repairs it.
- Quick search also finds redirection hosts by their domain or destination.
- New Certificates page: search, the provider, the expiry date in red once it has passed, and a status dot showing whether each certificate is in use and by how many hosts, listed on hover. Add one from Let's Encrypt by HTTP (with a reachability test) or DNS, or upload your own or an mTLS CA. Let's Encrypt certificates can be tested, renewed and downloaded; uploaded ones can get new files; a certificate can be deleted once nothing uses it. As in the original, users who may only view certificates can still test one.
- New 404 Hosts page, built like Redirection Hosts: search, groups, status with the nginx error, tick boxes, display options, enable, disable, delete and help.
- New 404 host popup for adding and editing, with the same fields as before and the same saved data.
- Quick search also finds 404 hosts by their domain.
- New Access Lists page: search, tick boxes, display options, delete and help, with each list's users, rules, satisfy setting and how many proxy hosts use it.
- New access list popup for adding and editing, with folding cards for users, rules and options, the same fields as before and the same saved data.
- Quick search also finds access lists by their name.
- New Streams page, built like the host pages: search by port, host, description or group, groups, protocols, status with the nginx error, tick boxes, display options, enable, disable, delete and help.
- New stream popup for adding and editing, with the same fields and saved data as before. A stream can also be saved without a forwarding port, which the original refused until one was typed and cleared.
- Quick search also finds streams by their port, description or destination.
- New Users page: search, tick boxes, display options, enable, disable, delete, set password and sign in as. Your own row can only be edited, so you can't lock yourself out.
- New user popup for adding and editing, with the same fields as before and a Permissions card, saving the same data.
- Quick search also finds users by name, nickname or email.
- The account menu edits your profile, changes your password and sets up two-factor sign-in with a QR code, backup codes and a way to turn it off. If your profile picture can't be loaded, the default picture shows instead of a broken image.
- First-run setup: a new install asks for the admin's name, email and password, then signs in.
- New Audit Logs page for admins, laid out like Cloudflare's logs: every change with a coloured bar and its time, the action, what it changed, its name and who made it, with no sort arrows. Search, display options, and a click on a row opens its saved details below it, coloured like Cloudflare's, with a copy button.
- A refused certificate upload, such as a key given as the certificate, shows the server's reason instead of a blank page.
- The Custom certificate popup has no Intermediate Certificate box, because NPMplus refuses every upload with one. Put the chain in the certificate file after your own certificate.
- A certificate in use shows a greyed-out ⋯ instead of none, and hovering it explains that it can't be deleted until its hosts use another certificate.
- New Settings page for admins: choose what NPMplus shows for addresses it has no host for (the congratulations page, a 404 page, no response, a redirect or your own HTML), saved the same way as before.
- New Dashboard, the first page after signing in: a card for each kind of host with how many there are, each opening its list. You only see cards for the hosts you may view.
- English and Estonian show their own flags in the language menu, which now lists every language without scrolling.
- Light theme in Cloudflare's greys and blue buttons, and blue buttons lighten at the top on hover in both themes. Text boxes and dropdowns have Cloudflare's faint edges and a thin grey edge when you click into them; switches and tick boxes have edges that are easy to see in both themes. A box with an error shows a stronger ring when you click into it.
- Dropdown lists look like Cloudflare's: one line per choice, with a short grey note on the right, such as a certificate's expiry date.
- Switching between light and dark changes the whole page at once, like Cloudflare.
- Pages open straight in the saved theme: the light theme no longer flashes dark while the page loads.
- On phones: footer links are easier to tap, Edit buttons line up, and a long nginx error shows one line until tapped.
- GitHub checks every change and can publish the image to `ghcr.io/laakdal/npmplus-shadcn` when started by hand.
- The page-not-found screen shows its title as a heading, so screen readers can jump to it.
- Focused controls show a solid blue ring, like Cloudflare.

### Different from the original UI

- Choosing another certificate, or none, removes the DNS provider and its credentials from the host. Certificates keep their own copy for renewals.
- Tab moves to the next field in the nginx configuration boxes instead of adding spaces, so the keyboard can reach Save.
- A custom location without a path can't be saved. The original dropped it without saying so.
- Typed text left in the domain box is added when you save, or blocks saving if it isn't a valid domain.
- Certificate and access list choices show shorter notes: only the expiry date, and only the number of users and rules.
- The Group box sits in the main part of the popup, under Access, instead of the Advanced tab, and lists the groups other hosts use in a dropdown as you click or type.
