# Deployment

The supported production target is the public project's static GitHub Pages site. Set the repository's Pages source to GitHub Actions. A push to main runs the unit suite, production build and browser tests before the Pages deployment. Pull requests run verification only. A release does not provision servers or paid data services. A fresh install requires HTTPS or localhost for the service worker.

Deploy the contents of dist at the target path, preserving assets, the service worker, manifest and icons. Vite uses relative asset paths and the service worker caches only its registration scope. Versions are keyed by bundled file contents. The Arcade cabinet links to the standalone origin so journal progress stays in one place.

The current application is eligible for evaluation as an itch.io HTML5 ZIP with index.html at the root. Test in itch.io's iframe, including storage partitioning, speech activation, offline scope, fullscreen and touch input, before storefront publication. The standalone origin is the installable PWA target.
