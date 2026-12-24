# Security review

By Claude, reading the code and running scans. Not an outside penetration test.

| Looked at | Found |
| --- | --- |
| Secrets in the repository and its history of this branch | none. The Android key and its password are git-ignored and exist only on the owner's laptop |
| Packages that ship (`npm audit --omit=dev`) | 0 known vulnerabilities |
| Packages used only to build and test | 19 (4 critical, 6 high, 8 moderate, 1 low). They are not in the app. Raising them means major versions of the build tools, so after release |
| Script injection | one `innerHTML`, of a constant. No `eval`, no `dangerouslySetInnerHTML`. Text from other hosts is put on the page as text |
| Content-Security-Policy | every host named one by one; a test fails if the code reaches one that is not |
| A copy brought in from a file | size limit, checked field by field, unknown keys ignored, joined and never executed |
| Damaged saved data | **found by the reviewer:** a damaged mistakes record could stop several screens from drawing. Fixed, tested |
| iPhone: microphone | **found:** permission was passed on to any page inside the view. Now only to the app's own page, and only the microphone |
| iPhone: links | other sites open in Safari; the view is bound to its own site |
| Android: `BridgeActivity` is open to other apps | it can do one thing, set the reminder's hour, and refuses any other number. The worst another app could do is move a reminder |
| Android: other receivers | closed to other apps |
| The audio proxy (`worker/`) | reads only, for named reciters |

## Left open

- GitHub Pages cannot send security headers, so the policy is in the page itself. That does not cover `frame-ancestors`: another
  site could show the app in a frame. There is no sign-in and nothing to steal by it today. Look again when accounts come.
- `localStorage` and downloads are not encrypted beyond what the phone does.
