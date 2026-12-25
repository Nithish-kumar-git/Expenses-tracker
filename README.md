![Home Budget: income and expenses, private to your browser](docs/header.jpg)

# Home Budget

A small income and expense tracker that runs entirely in the browser.

**[Open the app](https://nithish-kumar-git.github.io/Expenses-tracker/)** · [Case study](https://nithish-portfolio-seven.vercel.app/work/budget/)

[![CI](https://github.com/Nithish-kumar-git/Expenses-tracker/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Nithish-kumar-git/Expenses-tracker/actions/workflows/ci.yml)

![Overview page with monthly totals, an entry form and spending by category](docs/screenshot.png)

*Sample data.*

## What it does

- Records income and expenses with a category and date, and totals them by month or all time.
- Shows spending by category.
- Searches and filters the history, with undo after a delete.
- Downloads all entries as CSV.
- Generates random passwords with the browser's cryptographic random source.
- Works on phones and follows the system's light or dark setting.

## Where the data lives

Entries are kept in this browser's `localStorage` and are never sent anywhere. The name you enter only separates budgets on the same device. It is not a login, so anyone using the same browser profile can open them. Clearing browser data deletes the entries, so download a CSV first.

## Run and test

Open `index.html` in a browser. There is nothing to install or build.

```sh
node --test tests/*.test.js   # needs Node 20 or later
```

`budget.js` holds the calculations and is what the tests cover. `app.js` handles the page. A push to `main` runs the tests and publishes the site with GitHub Pages.

## History

- **22 Dec 2026** Redesigned, with categories, CSV export, tests and a corrected password generator ([#3](https://github.com/Nithish-kumar-git/Expenses-tracker/pull/3)).
- **30 Apr 2025** First version.
