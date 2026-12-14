# J. Sai Charan Teja setup

## How the site is organized

[The home page](../dist/index.html) loads the navigation, motion controls and the interactive processor. Each case study loads its own content plus [labs.js](../dist/assets/labs.js) for examples. [Tour assets](../dist/assets/tours) contain the screen carousel, canvas fallback, Three.js runtime and project films. The diagrams and interface illustrations live under [projects](../dist/assets/projects).

## Local review

Run `python test_site.py` from the root to check local assets. Serve only `dist` with the command in the README. Test the intro, motion switch, project filters, gallery, a sample calculation and the return link to the home page.

## Vercel

Import this repository from GitHub with the root set to the repository root. [vercel.json](../vercel.json) selects `dist`, disables installation and build commands and provides response headers. All scripts and videos are local. The site needs no service credentials or backend routes.

Review the preview on a narrow phone and desktop before promoting any deployment. When renaming a project repository, update its source link in both the README and the corresponding HTML page. Keep third-party license notices with their assets.
