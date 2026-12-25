---
name: land
description: Land finished work - put this branch on main, push, wait for the deploy, close the issue and remove the herdr worktree if there is one.
disable-model-invocation: true
---

# Land this work

The user typed `/land`. That approves everything below for the work done in this session: committing it, pushing to `main` (which deploys to GitHub Pages), closing its issue and removing this worktree. It approves nothing else. If they typed something after it, take it as extra instructions: "$ARGUMENTS".

Go in order. **If a step fails or something is unexpected, stop there and say what is done and what is not.** Never force-push, never use `--force` to remove a worktree, never skip a failing check, and don't discard changes to get past a step.

## 1. See where things stand

```bash
git status -sb && git branch --show-current && git worktree list
git fetch origin
git log --oneline origin/main..main
git log --oneline origin/main..HEAD
```

- The first entry of `git worktree list` is the main checkout, called `$MAIN` below. Shell variables don't last between commands, so write its path out.
- Work happens either on a branch in `$MAIN` itself, or in a linked worktree. In a linked worktree, `$MAIN` may be on any branch with changes of its own: they are someone else's, so leave them alone.
- Local `main` must not have commits that `origin/main` lacks, unless this session made them. If it does, stop and list them.
- Every commit in `origin/main..HEAD` is about to land. If some are not from this session's work or its issue, stop and ask.

## 2. Commit

- Commit what is left of this session's work, titled as the history has it: `fix(stl): wall off fully enclosed gaps in printed trays`. If it is for an issue, end the title with its number, as in `(#1)`. Say what changed for the player, and why.
- Don't write `Closes #1` or similar: it would close the issue before the deploy has succeeded.
- If there are changes you don't recognise, stop and ask.
- If there is nothing to land, stop.

## 3. Rebase and check

Other agents land too, so the branch may be behind.

```bash
git rebase origin/main
```

Resolve a conflict only when both sides' intent is clear. Otherwise run `git rebase --abort` and stop.

Then run both at the same time, on the rebased code, even if they passed before. The build type-checks too.

```bash
npm test
npm run build
```

If the rebase changed `package-lock.json`, run `npm ci` first. Fix what this work broke, commit it, and run them again. If the failure is also on `origin/main`, stop and say so.

## 4. Push

```bash
git push origin HEAD:main
```

This works whatever `$MAIN` has checked out, and git refuses it unless it is a fast-forward. If it is refused because someone landed in the meantime, fetch and go back to step 3. If it is refused for any other reason, stop.

Then bring local `main` up to date:

- Session in `$MAIN`: `git switch main && git merge --ff-only origin/main`.
- Session in a linked worktree, `$MAIN` on `main`: `git -C $MAIN merge --ff-only origin/main`. If its local changes block that, leave it and say so.
- Session in a linked worktree, `$MAIN` on another branch: `git fetch origin main:main`.

If the branch was also pushed under its own name, the rebase may have left that copy out of date. Leave it, and mention it in the summary.

## 5. Wait for the deploy

```bash
gh run list --branch main --commit "$(git rev-parse HEAD)" --json databaseId,status,conclusion
gh run watch <id> --exit-status
```

The run can take a few seconds to appear, and about two minutes to finish. If it was cancelled because a newer push replaced it, watch the newer one: it contains this work. If it failed, stop, leave the issue open and keep the worktree.

## 6. Close the issue

Only the issue this work was for, and only if it is fully solved. If parts are left, leave it open and say which.

```bash
gh issue close <n> --reason completed --comment "Done in <commit>. <what changed, in a sentence or two>"
```

Don't put an `@name` in the comment. With no issue, skip this step.

## 7. Remove the worktree

If the session is in `$MAIN`, skip the removal: stop the dev servers this session started, write the summary (the commits, the issue, and anything left open), and finish.

In a linked worktree, this ends the session, so it comes last, and **the summary has to come before it**.

1. Stop the dev servers and other processes this session started. One left running recreates the folder after it is removed.
2. `git status --short` must print nothing. If it prints something, stop.
3. Check that the workspace really is this worktree's: the entry of `herdr worktree list --cwd "$PWD"` whose `path` is this folder must have `open_workspace_id` equal to `$HERDR_WORKSPACE_ID` and `is_linked_worktree` true. If not, or if `HERDR_ENV` is not 1, leave the worktree and say so.
4. `herdr pane list --workspace "$HERDR_WORKSPACE_ID"` shows what else is open there. If another agent is in it, stop.
5. Write the summary as text: the commits, the issue, and anything left open.
6. Send it as a notification too, since this pane is about to close, then remove the worktree:

```bash
herdr notification show "Landed on Tangram" --body "<issue and what changed, one line>"
herdr worktree remove --workspace "$HERDR_WORKSPACE_ID"
```

The branch stays, already merged into `main`.
