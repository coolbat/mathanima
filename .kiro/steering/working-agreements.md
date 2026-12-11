# Working agreements

How the owner and Kiro work on this project.

- **Plan before building anything large.** Research first (keywords, competitor pages, model pricing, platform limits), write the plan as requirements → design → tasks, and wait for the owner's decisions before coding. The approved plans are in `.kiro/specs/`.
- **Report in Chinese.** The owner reads Chinese: summaries, questions and status reports are in Chinese; code, comments and commit messages are in English.
- **Don't lose data.** Back up the project before risky changes; never drop or rewrite user works; migrations only add.
- **Keep tests passing.** Run `npm test` after each task and `npm run check` before pushing. Work on a branch and open a pull request; `main` changes only through merged pull requests whose CI passed, and merging deploys. Visual changes also get a headless-Chrome screenshot on desktop (1440 × 900) and phone (390 × 844) and a look at the result.
- **Classic style is frozen.** It must stay pixel-identical to the prototype; `test/visual-parity.html` compares 20 template × palette pairs.
- **Verify, don't assume.** Say what was checked and how; say plainly what could not be checked (for example real Workers AI calls without an account).
- **Ports on the owner's machine:** 8788 is the owner's SSH tunnel; run the local dev server on 8789 there.
- **No unrequested features.** Recommend extras with trade-offs instead of building them.
