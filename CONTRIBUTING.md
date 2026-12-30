# Contributing

Issues and pull requests are welcome.

Each release arrives here as a single commit, so a pull request is reviewed as usual but not merged
directly: once it's accepted, we add it to the next release and close the pull request with a
comment. "Closed" doesn't mean rejected.

To check a change you need Node.js 24 or later:

```sh
npm install
npm run fmt
npm run lint
npm run typecheck
npm test
npm run build
```

A change to what screen readers hear is easiest to review with a note in the pull request of what
you tried it with: VoiceOver, TalkBack, NVDA or JAWS, and which browser or device.

By contributing, you agree to license your work under the [MIT licence](LICENSE).
