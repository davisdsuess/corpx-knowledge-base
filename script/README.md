# Script

This is where you can store all the scripts you want to use in your project.

## url-checker

This script will crawl all the pages of this website and call each external URL to make sure none return a 404 error. These are markdown pages.

Usage: `node script/url-checker.js --timeout <seconds> [--directory <posts dir>]`. In CI the timeout comes from the repository variable `URL_CHECKER_TIMEOUT`.

## front-matter-checker

Checks that every article in `src/posts/**/posts/*.md` has a non-empty `title` and `summary` and an `eleventyNavigation` block with `key`, `parent` and a numeric `order`. Keys and orders must be unique within a section. The script exits with 1 and lists every problem it finds.

Usage: `node script/front-matter-checker.js [--directory <posts dir>]`

The `test` job in `.github/workflows/deploy.yaml` runs every `*.js` file in this folder, so new checks only need to be dropped in here.
