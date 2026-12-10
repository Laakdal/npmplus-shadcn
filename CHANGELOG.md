# Changelog

Changes to the shadcn UI for NPMplus, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Each release names the NPMplus version it is built on.

## Unreleased

Built on NPMplus `2026-12-09-r2`.

### Added

- New sign-in page with a dark theme, including two-factor codes and OIDC.
- New layout: sidebar menu, language and theme buttons, and a slide-out menu on phones. Pages that are not ready yet say so.
- New Proxy Hosts list: search, sorting, groups, status with the nginx error, enable, disable, delete and help.
- New proxy host popup for adding, editing and cloning, with the same four tabs as before and a warning before unsaved changes are lost.
- GitHub checks every change and can publish the image to `ghcr.io/laakdal/npmplus-shadcn` when started by hand.
