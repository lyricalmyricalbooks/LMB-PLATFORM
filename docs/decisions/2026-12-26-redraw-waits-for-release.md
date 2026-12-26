# A redraw waits for the release that is under way

26 December 2026. The first release with a drawn `/links` published it at 02:16, and it was gone by 02:33. While the
release was still running its checks, the platform's own drawing run (`services/release-runner/drawing.js`) saw that the
test shops had changed (the checks themselves change them) and drew them with the version on their record, which is the
older one until the checks pass. That put older pages back and removed the one page only the new version draws. The
release then skipped those shops, because it had already drawn them.

- Each shop's catalogue file now carries the version that drew it, next to its snapshot time.
- A shop drawn within two hours by a version other than its record's is left alone. Its change is still newer than the
  file, so the next look after the release draws it, with the new version.
- Two hours is the limit, so a release that stopped halfway never holds a shop's pages up for long.
