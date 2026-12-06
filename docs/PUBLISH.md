# Publishing the site on GitHub Pages — a beginner's guide

This guide assumes you have never published a website. It takes about 20 minutes. You need:

- a free GitHub account (https://github.com/signup);
- Git installed on your computer (https://git-scm.com/downloads);
- Node.js 22 installed (https://nodejs.org), only needed to test the site on your computer first.

In the commands below, replace `YOUR-USERNAME` with your GitHub username.

> **Current state of this project:** the repository is https://github.com/axpood/how-french-is-it and the site is live at https://axpood.github.io/how-french-is-it/. Steps 1 to 5 are already done. To publish a change, go to **Updating the live site** below. Steps 1 to 5 stay here in case you need to publish the project again from scratch (for example under another account).

---

## Step 1 — Test the site on your computer (optional but recommended)

Open a terminal (on Windows: *PowerShell*) in the project folder `how-french-is-it`, then run:

```bash
npm install        # downloads the tools (once)
npm test           # runs the automatic tests: they should all pass
npm run build      # builds the site into the dist/ folder
npm run preview    # opens a local preview
```

Then open http://localhost:4173/how-french-is-it/ in your browser. Press `Ctrl+C` in the terminal to stop the preview.

## Step 2 — Create the repository on GitHub

1. Go to https://github.com/new.
2. **Repository name:** `how-french-is-it`. Use this exact name: the site is configured for the address `…/how-french-is-it/` (see `base` in `vite.config.ts`).
3. Choose **Public**. On a free account, GitHub Pages works only with public repositories.
4. Do **not** tick "Add a README", ".gitignore" or "license": the project already has them.
5. Click **Create repository**.

## Step 3 — First push

In the terminal, in the project folder:

```bash
git init
git add .
git commit -m "First version of How French Is It?"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/how-french-is-it.git
git push -u origin main
```

The first time, Git will ask you to sign in to GitHub (a browser window opens). The raw OECD file is about 16 MB: this is normal and well under GitHub's limits.

## Step 4 — Turn on GitHub Pages

1. On GitHub, open your repository, then **Settings** (top bar) → **Pages** (left menu).
2. Under **Build and deployment** → **Source**, choose **GitHub Actions**.
3. That's all: the file `.github/workflows/deploy.yml` already contains the instructions. It installs the tools, runs the tests, builds the site and publishes it.

## Step 5 — Check the deployment

1. Open the **Actions** tab of your repository. A run called "Build, test and deploy to GitHub Pages" appears.
2. Wait for the green tick (usually 1 to 3 minutes). A red cross means a step failed: click it to read which one (most often a failing test).
3. Your site is at: **https://YOUR-USERNAME.github.io/how-french-is-it/**
4. Check, on a computer and on a phone, that:
   - the home page opens, and "Start the quiz" works;
   - the Findings, Explorer, Overview, Over time and Compare pages show charts and tables;
   - the quiz goes to the end and shows a score;
   - the address `https://YOUR-USERNAME.github.io/how-french-is-it/sitemap.xml` shows your own address (not `YOUR-GITHUB-USERNAME`);
   - an address that does not exist (e.g. `…/how-french-is-it/test`) sends you back to the home page.

Each time you push to `main`, the site is rebuilt and republished automatically.

## Updating the live site (branch, pull request, merge)

The live site is rebuilt from the `main` branch only. Work on another branch, check it, then merge:

1. Create a branch and push it:
   ```bash
   git checkout -b my-change
   # … edit files …
   npm test && npm run build      # both must pass
   git add -A
   git commit -m "Describe the change"
   git push -u origin my-change
   ```
   Pushing a branch other than `main` does **not** change the live site.
2. On GitHub, a yellow banner offers **Compare & pull request**. Click it, describe what changed, and click **Create pull request**.
3. Read the list of changed files. When you are ready, click **Merge pull request**, then **Confirm merge**.
4. Open the **Actions** tab: a new run starts on `main`. When it shows a green tick (1 to 3 minutes), the live site is updated. If it shows a red cross, the old version stays online; click the run to see which step failed.
5. Open the live site and press `Ctrl+F5` (or `Cmd+Shift+R` on a Mac) to skip the browser cache.

## Step 6 — Being found on Google (Google Search Console)

**Important:** Google decides alone whether and when to index a page. Indexing is **never guaranteed**. It usually takes **a few days to a few weeks**. Nothing in this project can force it.

To help Google find the site:

1. Go to https://search.google.com/search-console and sign in with a Google account.
2. Click **Add property** and choose **URL prefix**. Type `https://YOUR-USERNAME.github.io/how-french-is-it/`.
3. Choose the verification method **HTML file**. Google gives you a file named like `google1234abcd.html`.
4. Put that file, unchanged, in the project's `public/` folder. Then run:
   ```bash
   git add public/
   git commit -m "Add Google Search Console verification file"
   git push
   ```
5. Wait for the green tick in **Actions**, then click **Verify** in Search Console.
6. In Search Console, open **Sitemaps** (left menu). Type `sitemap.xml` and click **Submit**.
7. Optionally, open **URL inspection**, paste the address of your site and click **Request indexing**.
8. Come back a few days later: the **Pages** report shows whether Google has indexed the site.

Because the site uses addresses like `#/quiz`, Google treats everything after `#` as part of the same page. Only the home page is sure to be crawled; the Quiz, Findings, Explorer and other views are **not** guaranteed to appear as separate results. This is a known limit of hash routing, and this project does not try to work around it. Nothing here can promise a good position in Google results.

## Troubleshooting

| Problem | What to do |
|---|---|
| The page is blank | Check that the repository is named exactly `how-french-is-it`. If you chose another name, change `BASE` in `vite.config.ts` to `'/your-name/'` and push again |
| 404 error at the site address | Check that Settings → Pages → Source is set to **GitHub Actions**, and that the last run in **Actions** is green |
| A test fails in Actions | Run `npm test` on your computer to see the same message |
| `npm run build` says the data is out of date | Run `npm run build:data`, then commit the updated `src/data/*.json` |
