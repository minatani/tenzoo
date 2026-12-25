# Reporting a security problem

[日本語](SECURITY.md) | English

If you find a security problem (a vulnerability) in tenzoo, **do not open a public issue**. Report it privately on
GitHub instead.

- Use [Security → Report a vulnerability](https://github.com/minatani/tenzoo/security/advisories/new) (only you and
  the owner can read the report).
- If that form is not available, open an issue that says only "I have a security report" (no details). You will get a
  reply with a private way to send it.

If you can, include:

- what happens (for example, "opening a file sends data somewhere") and why it matters
- steps to reproduce it, with the files you used (`.tzs`, `.tenzoo`, `.edl`, images and so on)
- your browser or Node.js and its version, and your OS

## Scope

Only the `main` branch and the latest version published at
[https://minatani.github.io/tenzoo/](https://minatani.github.io/tenzoo/) are covered. Older versions are not fixed.

Problems of particular interest:

- opening a figure file (`.tenzoo`, `.edl`, SVG, images, CSV and so on) runs a script or sends data somewhere
- a script (`.tzs`) runs outside the browser worker, or outside the limits of the command line
  (`node bin/tenzoo.mjs`): writing files, starting other programs, or connecting to the network
- sending to a braille printer (Web Serial or the network) reaches something that was not chosen
- a page of the site can be made to run a script written by someone else

## Out of scope

- the results of running an untrusted `.tzs` yourself (a script is a program that makes a figure, and whoever runs it
  is expected to check it first; breaking out of the limits listed above is in scope)
- things that come from how GitHub Pages works (the response headers cannot be set, the `github.io` origin is shared
  with other sites, and so on)
- problems in browsers, Node.js or GitHub themselves
- problems that only happen on your own computer, such as a very large file slowing the browser down

## Replies and fixes

tenzoo is a personal project, so there is no promised time for replies or fixes, but reports are looked at as soon as
possible. Once a problem is fixed, it is announced in a GitHub security advisory after talking with the reporter (who
also decides whether their name is shown).
