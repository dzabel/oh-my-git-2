import {Repository, GitCommit, GitBlob} from "./repository"
import type {ObjectID} from "./repository"
import {CardID} from "./cards"
import {uniq} from "lodash"
import {msg} from "svelte-i18n-lingui"

// The other repositories (for example remotes), before and after.
type OtherRepos = [Repository, Repository][]

export class Achievement {
    constructor(
        public description: string,
        public checkFunction: (
            b: Repository,
            a: Repository,
            others: OtherRepos,
        ) => number,
        public requiredCards: CardID[] = [],
    ) {}
    check(before: Repository, after: Repository, others: OtherRepos = []) {
        return this.checkFunction(before, after, others)
    }
}

export type AchievementID = keyof ReturnType<typeof getAchievements>

// The achievements of the bonus levels. They don't count for the diploma, and
// are only tracked when the bonus levels are unlocked.
export const bonusAchievements: string[] = [
    "PICKAXE",
    "BISECT_RUN",
    "AUTOSQUASH",
    "REBASE_ONTO",
    "CHERRY_PICK_X",
    "REVERT_MERGE",
    "FSCK",
    "WORKTREE",
    "PLUMBING",
]

export function getAchievements() {
    return {
        CREATE_FILE: new Achievement(
            msg`Create files (with different content)`,
            (b: Repository, a: Repository) => {
                let bContentCounts = getContentCount(b)
                let aContentCounts = getContentCount(a)

                // Count how many new contents appeared.
                return Object.keys(aContentCounts).filter(
                    (t) => !Object.keys(bContentCounts).includes(t),
                ).length
            },
            [CardID.Create, CardID.Append],
        ),
        DELETE_FILE: new Achievement(
            msg`Delete files (with different content)`,
            (b: Repository, a: Repository) => {
                let bContentCounts = getContentCount(b)
                let aContentCounts = getContentCount(a)

                // Count how many contents disappeared.
                return Object.keys(bContentCounts).filter(
                    (t) => !Object.keys(aContentCounts).includes(t),
                ).length
            },
            [CardID.Remove],
        ),
        COPY_FILE: new Achievement(
            msg`Make copies of files`,
            (b: Repository, a: Repository) => {
                // Strategy: count how many files have identical copies in the working directory. In the after state, there must be more copies of identical content than before.
                let contentCountBefore = getContentCount(b)
                let contentCountAfter = getContentCount(a)

                // Count how many contents now have more copies than before (but existed before).
                return Object.keys(contentCountAfter).filter(
                    (content) =>
                        contentCountBefore[content] !== undefined &&
                        contentCountAfter[content] >
                            contentCountBefore[content],
                ).length
            },
            [CardID.Copy],
        ),
        MOVE_FILE: new Achievement(
            msg`Move files`,
            (b: Repository, a: Repository) => {
                // Strategy: In the after state, there must be a file with the same content as before, but a different name.

                let bFiles = workingDirectoryEntries(b)
                let aFiles = workingDirectoryEntries(a)

                // For each file in a, count it if there was a file with the same content in b, but a different name, and that name is not in a.
                return Object.keys(aFiles).filter(
                    (name) =>
                        !Object.keys(bFiles).includes(name) &&
                        Object.entries(bFiles).filter(
                            ([name2, content]) =>
                                content === aFiles[name] &&
                                name2 !== name &&
                                !Object.keys(aFiles).includes(name2),
                        ).length > 0,
                ).length
            },
            [CardID.Move],
        ),
        // MODIFY_FILE
        ADD_TO_INDEX: new Achievement(
            msg`Add files to the index`,
            (b: Repository, a: Repository) => {
                let bEntryNames = b.index.entries.map((e) => e.name)
                let aEntryNames = a.index.entries.map((e) => e.name)

                // Find all entries that are in a but not in b.
                let newEntries = aEntryNames.filter(
                    (t) => !bEntryNames.includes(t),
                )
                return newEntries.length
            },
            [CardID.Add, CardID.Create],
        ),
        DELETE_FROM_INDEX: new Achievement(
            msg`Delete entries from the index`,
            (b: Repository, a: Repository) => {
                let bEntryNames = b.index.entries.map((e) => e.name)
                let aEntryNames = a.index.entries.map((e) => e.name)

                // Find all entries that are in b but not in a.
                let deletedEntries = bEntryNames.filter(
                    (t) => !aEntryNames.includes(t),
                )
                return deletedEntries.length
            },
            [CardID.RmCached],
        ),
        RESTORE_FROM_INDEX: new Achievement(
            msg`Restore files from the index`,
            (b: Repository, a: Repository) => {
                // Loop through index, and count how many files have identical copies in the working directory.
                let identicalOIDs: ObjectID[] = []
                for (let indexEntry of b.index.entries) {
                    let workingDirectoryEntry = b.workingDirectory.entries.find(
                        (e) => e.name === indexEntry.name,
                    )
                    if (
                        workingDirectoryEntry !== undefined &&
                        workingDirectoryEntry.oid === indexEntry.oid
                    ) {
                        identicalOIDs.push(indexEntry.oid)
                    }
                }

                // Count the same things for the "after" state.
                let identicalOIDsAfter = []
                for (let indexEntry of a.index.entries) {
                    let workingDirectoryEntry = a.workingDirectory.entries.find(
                        (e) => e.name === indexEntry.name,
                    )
                    if (
                        workingDirectoryEntry !== undefined &&
                        workingDirectoryEntry.oid === indexEntry.oid
                    ) {
                        // Check that this OID was in the index in the "before" state.
                        if (
                            b.index.entries.find(
                                (e) => e.oid === indexEntry.oid,
                            )
                        ) {
                            identicalOIDsAfter.push(indexEntry.oid)
                        }
                    }
                }

                // Count how many OIDs are in the "after" state but not in the "before" state.
                let newIdenticalEntries = identicalOIDsAfter.filter(
                    (t) => !identicalOIDs.includes(t),
                )
                return newIdenticalEntries.length
            },
            [CardID.Add, CardID.Create],
        ),
        // EMPTY_INDEX
        CREATE_COMMIT: new Achievement(
            msg`Create commits`,
            (b: Repository, a: Repository) => {
                let bCommitIDs = Object.values(b.objects)
                    .filter((o) => o instanceof GitCommit)
                    .map((o) => o.oid)
                let aCommitIDs = Object.values(a.objects)
                    .filter((o) => o instanceof GitCommit)
                    .map((o) => o.oid)

                let newCommits = aCommitIDs.filter(
                    (t) => !bCommitIDs.includes(t),
                )
                return newCommits.length
            },
            [CardID.Commit, CardID.Create, CardID.Add],
        ),
        DETACH_HEAD: new Achievement(
            msg`Detach your HEAD (from a non-detached state)`,
            (b: Repository, a: Repository) => {
                if (
                    Object.keys(b.refs).includes("HEAD") &&
                    Object.keys(a.refs).includes("HEAD")
                ) {
                    if (
                        b.refs["HEAD"].target.startsWith("refs/heads/") &&
                        !a.refs["HEAD"].target.startsWith("refs/heads/")
                    ) {
                        return 1
                    }
                }
                return 0
            },
            [CardID.SwitchDetach],
        ),
        // CREATE_BRANCH
        CREATE_TAGS: new Achievement(
            msg`Create tags`,
            (b: Repository, a: Repository) => {
                let bTags = Object.keys(b.refs).filter((r) =>
                    r.startsWith("refs/tags/"),
                )
                let aTags = Object.keys(a.refs).filter((r) =>
                    r.startsWith("refs/tags/"),
                )

                // Find all tags that are in a but not in b.
                let newTags = aTags.filter((t) => !bTags.includes(t))
                return newTags.length
            },
            [CardID.Tag, CardID.Commit, CardID.Create, CardID.Add],
        ),
        // DELETE_TAGS
        CREATE_TAGS_DIFFERENT_COMMITS: new Achievement(
            msg`Create tags on different commits`,
            (b: Repository, a: Repository) => {
                let bTags = uniq(
                    Object.values(b.refs)
                        .filter((r) => r.name.startsWith("refs/tags/"))
                        .map((r) => r.target),
                )

                let aTags = uniq(
                    Object.values(a.refs)
                        .filter((r) => r.name.startsWith("refs/tags/"))
                        .map((r) => r.target),
                )

                // Find all tags that are in a but not in b.
                let newTags = aTags.filter((t) => !bTags.includes(t))
                return newTags.length
            },
            [CardID.Tag, CardID.Commit, CardID.Create, CardID.Add],
        ),
        MERGE_CONFLILCT: new Achievement(
            msg`Create a merge conflict`,
            (b: Repository, a: Repository) => {
                // Count index entries with stage number != 0
                let beforeIndexEntriesOfStageUnequal0 = b.index.entries.filter(
                    (e) => e.stage !== 0,
                ).length

                // The same in the after state.
                let afterIndexEntriesOfStageUnequal0 = a.index.entries.filter(
                    (e) => e.stage !== 0,
                ).length

                if (
                    beforeIndexEntriesOfStageUnequal0 === 0 &&
                    afterIndexEntriesOfStageUnequal0 > 0
                ) {
                    return 1
                } else {
                    return 0
                }
            },
            [CardID.Commit, CardID.Merge],
        ),
        OCTOPUS_MERGE: new Achievement(
            msg`Create a merge commit with three parents`,
            (b: Repository, a: Repository) => {
                let tripleMergeBefore: ObjectID[] = []
                for (let object of Object.values(b.objects)) {
                    if (object instanceof GitCommit) {
                        if (object.parents.length == 3) {
                            tripleMergeBefore.push(object.oid)
                        }
                    }
                }

                let tripleMergeAfter: ObjectID[] = []
                for (let object of Object.values(a.objects)) {
                    if (object instanceof GitCommit) {
                        if (object.parents.length == 3) {
                            tripleMergeAfter.push(object.oid)
                        }
                    }
                }

                let newTripleMerges = tripleMergeAfter.filter(
                    (t) => !tripleMergeBefore.includes(t),
                )
                return newTripleMerges.length
            },
            [CardID.Joker],
        ),
        INIT_REPO: new Achievement(
            msg`Create a new repository`,
            (b: Repository, a: Repository) => {
                return b.empty && !a.empty && remoteRefs(a).length === 0 ? 1 : 0
            },
            [CardID.Init],
        ),
        SET_IDENTITY: new Achievement(
            msg`Tell Git your name or email address`,
            (b: Repository, a: Repository) => {
                return countCommands(b, a, /^git config .*user\.(name|email)/)
            },
            [CardID.ConfigName],
        ),
        LOOK_AROUND: new Achievement(
            msg`Look around with git status, git log and git diff`,
            (b: Repository, a: Repository) => {
                let used = (regex: RegExp) =>
                    a.commands.some((c) => regex.test(c))
                return newCommands(b, a).length > 0 &&
                    used(/^git status/) &&
                    used(/^git log/) &&
                    used(/^git diff/)
                    ? 1
                    : 0
            },
            [CardID.Status, CardID.Log, CardID.Diff],
        ),
        DIFF_STAGED: new Achievement(
            msg`Look at the changes in the index`,
            (b: Repository, a: Repository) => {
                return countCommands(b, a, /^git diff .*--(staged|cached)/)
            },
            [CardID.DiffCached],
        ),
        CREATE_BRANCH: new Achievement(
            msg`Create branches`,
            (b: Repository, a: Repository) => {
                if (commits(b).length === 0) {
                    // The first commit creates the main branch.
                    return 0
                }
                return added(branches(b), branches(a)).length
            },
            [CardID.Branch],
        ),
        COMMIT_ON_BRANCH: new Achievement(
            msg`Make a commit on a branch other than main`,
            (b: Repository, a: Repository) => {
                let branch = a.refs["HEAD"]?.target
                if (
                    !branch?.startsWith("refs/heads/") ||
                    branch === "refs/heads/main"
                ) {
                    return 0
                }
                let commit = a.objects[a.refs[branch]?.target]
                return commit instanceof GitCommit &&
                    !b.objects[commit.oid] &&
                    commit.parents.includes(b.refs[branch]?.target)
                    ? 1
                    : 0
            },
            [CardID.Branch, CardID.Switch, CardID.Commit],
        ),
        REATTACH_HEAD: new Achievement(
            msg`Attach your detached HEAD to a branch again`,
            (b: Repository, a: Repository) => {
                return isDetached(b) &&
                    a.refs["HEAD"]?.target.startsWith("refs/heads/")
                    ? 1
                    : 0
            },
            [CardID.Switch, CardID.SwitchCreate],
        ),
        DELETE_BRANCH: new Achievement(
            msg`Delete branches`,
            (b: Repository, a: Repository) => {
                return added(branches(a), branches(b)).length
            },
            [CardID.BranchDelete],
        ),
        MOVE_BRANCH: new Achievement(
            msg`Move a branch to a commit that already existed`,
            (b: Repository, a: Repository) => {
                return branches(a).filter((name) => {
                    let before = b.refs[name]?.target
                    let after = a.refs[name].target
                    return (
                        before !== undefined &&
                        before !== after &&
                        b.objects[after] !== undefined
                    )
                }).length
            },
            [CardID.BranchForce],
        ),
        MERGE: new Achievement(
            msg`Create merge commits`,
            (b: Repository, a: Repository) => {
                return newCommits(b, a).filter(
                    (c) => c.parents.length === 2 && !isStash(a, c),
                ).length
            },
            [CardID.Merge],
        ),
        RESOLVE_CONFLICT: new Achievement(
            msg`Resolve a merge conflict`,
            (b: Repository, a: Repository) => {
                let conflictBefore = b.index.entries.some((e) => e.stage !== 0)
                let conflictAfter = a.index.entries.some((e) => e.stage !== 0)
                let merged = newCommits(b, a).some((c) => c.parents.length > 1)
                return conflictBefore && !conflictAfter && merged ? 1 : 0
            },
            [CardID.Merge, CardID.Add, CardID.Commit],
        ),
        FETCH_OR_PULL: new Achievement(
            msg`Get new commits from a remote (fetch or pull)`,
            (b: Repository, a: Repository) => {
                return remoteRefs(a).filter(
                    (name) =>
                        b.refs[name]?.target !== a.refs[name].target &&
                        b.objects[a.refs[name].target] === undefined,
                ).length
            },
            [CardID.Fetch, CardID.Pull],
        ),
        PUSH: new Achievement(
            msg`Push commits to a remote`,
            (b: Repository, a: Repository, others: OtherRepos) => {
                let count = 0
                for (let [otherBefore, otherAfter] of others) {
                    count += newCommits(otherBefore, otherAfter).filter(
                        (c) => a.objects[c.oid] !== undefined,
                    ).length
                }
                return count
            },
            [CardID.Push],
        ),
        PUSH_MERGE: new Achievement(
            msg`Combine your changes with someone else's, and push the result`,
            (b: Repository, a: Repository, others: OtherRepos) => {
                for (let [otherBefore, otherAfter] of others) {
                    let pushedMerges = newCommits(
                        otherBefore,
                        otherAfter,
                    ).filter(
                        (c) =>
                            c.parents.length > 1 &&
                            a.objects[c.oid] !== undefined,
                    )
                    if (pushedMerges.length > 0) {
                        return 1
                    }
                }
                return 0
            },
            [CardID.Pull, CardID.Push],
        ),
        CLONE: new Achievement(
            msg`Clone a repository`,
            (b: Repository, a: Repository) => {
                return b.empty &&
                    !a.empty &&
                    remoteRefs(a).some((r) =>
                        r.startsWith("refs/remotes/origin/"),
                    )
                    ? 1
                    : 0
            },
            [CardID.Clone],
        ),
        PULL_REQUEST: new Achievement(
            msg`Push a new branch, to open a pull request`,
            (b: Repository, a: Repository, others: OtherRepos) => {
                let count = 0
                for (let [otherBefore, otherAfter] of others) {
                    count += added(branches(otherBefore), branches(otherAfter))
                        .filter((name) => name !== "refs/heads/main")
                        .filter((name) => a.refs[name] !== undefined).length
                }
                return count
            },
            [CardID.SwitchCreate, CardID.PushUpstream],
        ),
        PRUNE: new Achievement(
            msg`Clean up branches that are gone on the remote`,
            (b: Repository, a: Repository) => {
                return added(remoteRefs(a), remoteRefs(b)).length
            },
            [CardID.FetchPrune],
        ),
        REBASE: new Achievement(
            msg`Rebase a branch`,
            (b: Repository, a: Repository) => {
                return newReflog(b, a).filter((c) =>
                    c.startsWith("rebase (finish)"),
                ).length
            },
            [CardID.Rebase],
        ),
        REBASE_CONFLICT: new Achievement(
            msg`Resolve a conflict during a rebase`,
            (b: Repository, a: Repository) => {
                return b.rebasing &&
                    !a.rebasing &&
                    newReflog(b, a).some((c) => c.startsWith("rebase (finish)"))
                    ? 1
                    : 0
            },
            [CardID.Rebase, CardID.Add, CardID.RebaseContinue],
        ),
        INTERACTIVE_REBASE: new Achievement(
            msg`Change the order of commits with an interactive rebase`,
            (b: Repository, a: Repository) => {
                return countCommands(b, a, /^git rebase .*(-i|--interactive)/) >
                    0 && newReflog(b, a).some((c) => c.startsWith("rebase"))
                    ? 1
                    : 0
            },
            [CardID.RebaseInteractive],
        ),
        SAFE_FORCE_PUSH: new Achievement(
            msg`Overwrite a remote branch safely, with --force-with-lease`,
            (b: Repository, a: Repository, others: OtherRepos) => {
                let changed = others.some(
                    ([otherBefore, otherAfter]) =>
                        newCommits(otherBefore, otherAfter).length > 0,
                )
                return changed &&
                    countCommands(b, a, /^git push .*--force-with-lease/) > 0
                    ? 1
                    : 0
            },
            [CardID.PushForceWithLease],
        ),
        RESTORE_FROM_COMMIT: new Achievement(
            msg`Restore a file from an older commit`,
            (b: Repository, a: Repository) => {
                return countCommands(b, a, /^git restore .*(-s |--source)/)
            },
            [CardID.RestoreS],
        ),
        AMEND: new Achievement(
            msg`Change the last commit (amend)`,
            (b: Repository, a: Repository) => {
                return newReflog(b, a).filter((c) =>
                    c.startsWith("commit (amend)"),
                ).length
            },
            [CardID.CommitAmend],
        ),
        RESET: new Achievement(
            msg`Move back in time with git reset`,
            (b: Repository, a: Repository) => {
                return newReflog(b, a).filter(
                    (c) =>
                        c.startsWith("reset:") && c !== "reset: moving to HEAD",
                ).length
            },
            [CardID.Reset, CardID.ResetSoft],
        ),
        RESET_HARD: new Achievement(
            msg`Throw away changes with git reset --hard`,
            (b: Repository, a: Repository) => {
                return countCommands(b, a, /^git reset .*--hard/)
            },
            [CardID.ResetHard],
        ),
        REVERT: new Achievement(
            msg`Undo a commit with a new commit (revert)`,
            (b: Repository, a: Repository) => {
                // The message is the last line of the commit message. When a
                // merge is reverted, it's "changes made to <commit>.".
                return newCommits(b, a).filter(
                    (c) =>
                        c.message.startsWith("This reverts commit") ||
                        c.message.startsWith("changes made to "),
                ).length
            },
            [CardID.Revert],
        ),
        REFLOG: new Achievement(
            msg`Go back to where you have been before, with the reflog`,
            (b: Repository, a: Repository) => {
                return countCommands(b, a, /^git .*@\{[0-9]+\}/)
            },
            [CardID.Reflog, CardID.SwitchDetach],
        ),
        BISECT: new Achievement(
            msg`Find a bad commit with git bisect`,
            (b: Repository, a: Repository) => {
                return countCommands(b, a, /^git bisect (good|bad|run)/) > 0
                    ? 1
                    : 0
            },
            [CardID.BisectStart, CardID.BisectGood, CardID.BisectBad],
        ),
        STASH: new Achievement(
            msg`Put changes aside with git stash`,
            (b: Repository, a: Repository) => {
                return countCommands(b, a, /^git stash( push| save| -u|$)/)
            },
            [CardID.Stash],
        ),
        STASH_POP: new Achievement(
            msg`Get stashed changes back`,
            (b: Repository, a: Repository) => {
                return countCommands(b, a, /^git stash (pop|apply)/)
            },
            [CardID.StashPop],
        ),
        STASH_CLEAR: new Achievement(
            msg`Throw away stashed changes`,
            (b: Repository, a: Repository) => {
                return countCommands(b, a, /^git stash (clear|drop)/)
            },
            [CardID.StashClear],
        ),
        STASH_BRANCH: new Achievement(
            msg`Turn stashed changes into a branch`,
            (b: Repository, a: Repository) => {
                return countCommands(b, a, /^git stash branch/)
            },
            [CardID.StashBranch],
        ),
        DELETE_TAG: new Achievement(
            msg`Delete tags`,
            (b: Repository, a: Repository) => {
                return added(tags(a), tags(b)).length
            },
            [CardID.TagDelete],
        ),
        PUSH_TAG: new Achievement(
            msg`Push tags to a remote`,
            (b: Repository, a: Repository, others: OtherRepos) => {
                let count = 0
                for (let [otherBefore, otherAfter] of others) {
                    count += added(tags(otherBefore), tags(otherAfter)).length
                }
                return count
            },
            [CardID.PushTags],
        ),
        // Achievements of the bonus levels.
        PICKAXE: new Achievement(
            msg`Search the history with git log -S, git log -G or git blame`,
            (b: Repository, a: Repository) => {
                return countCommands(b, a, /^git (log\b.*\s-[SG]|blame)/)
            },
        ),
        BISECT_RUN: new Achievement(
            msg`Let a script find the bad commit with git bisect run`,
            (b: Repository, a: Repository) => {
                return countCommands(b, a, /^git bisect run/)
            },
            [CardID.BisectRun],
        ),
        AUTOSQUASH: new Achievement(
            msg`Squash fixup commits with git rebase --autosquash`,
            (b: Repository, a: Repository) => {
                return countCommands(b, a, /^git rebase .*--autosquash/)
            },
            [CardID.CommitFixup, CardID.RebaseAutosquash],
        ),
        REBASE_ONTO: new Achievement(
            msg`Move commits to another base with git rebase --onto`,
            (b: Repository, a: Repository) => {
                return countCommands(b, a, /^git rebase .*--onto/)
            },
            [CardID.RebaseOnto],
        ),
        CHERRY_PICK_X: new Achievement(
            msg`Backport a fix with git cherry-pick -x`,
            (b: Repository, a: Repository) => {
                return newCommits(b, a).filter((c) =>
                    c.message.startsWith("(cherry picked from commit"),
                ).length
            },
            [CardID.CherryPickX],
        ),
        REVERT_MERGE: new Achievement(
            msg`Undo a merge with git revert -m 1`,
            (b: Repository, a: Repository) => {
                return newCommits(b, a).filter((c) =>
                    c.message.startsWith("changes made to "),
                ).length
            },
            [CardID.RevertMerge],
        ),
        FSCK: new Achievement(
            msg`Find lost commits with git fsck`,
            (b: Repository, a: Repository) => {
                return countCommands(b, a, /^git fsck/)
            },
            [CardID.Fsck],
        ),
        WORKTREE: new Achievement(
            msg`Work on two branches at once with git worktree`,
            (b: Repository, a: Repository) => {
                return countCommands(b, a, /^git worktree add/)
            },
            [CardID.WorktreeAdd],
        ),
        PLUMBING: new Achievement(
            msg`Build a commit by hand with git commit-tree`,
            (b: Repository, a: Repository) => {
                return countCommands(b, a, /^git commit-tree/)
            },
        ),
    }
}

// Ref names that are in "after", but not in "before".
function added(before: string[], after: string[]): string[] {
    return after.filter((name) => !before.includes(name))
}

function refsStartingWith(repository: Repository, prefix: string): string[] {
    return Object.keys(repository.refs).filter((r) => r.startsWith(prefix))
}

function branches(repository: Repository): string[] {
    return refsStartingWith(repository, "refs/heads/")
}

function tags(repository: Repository): string[] {
    return refsStartingWith(repository, "refs/tags/")
}

function remoteRefs(repository: Repository): string[] {
    return refsStartingWith(repository, "refs/remotes/").filter(
        (r) => !r.endsWith("/HEAD"),
    )
}

function isDetached(repository: Repository): boolean {
    let head = repository.refs["HEAD"]
    return head !== undefined && !head.target.startsWith("refs/")
}

function commits(repository: Repository): GitCommit[] {
    return Object.values(repository.objects).filter(
        (o) => o instanceof GitCommit,
    ) as GitCommit[]
}

function newCommits(b: Repository, a: Repository): GitCommit[] {
    return commits(a).filter((c) => b.objects[c.oid] === undefined)
}

// Stash entries are commits with two parents, but they are not merges.
function isStash(repository: Repository, commit: GitCommit): boolean {
    return repository.refs["refs/stash"]?.target === commit.oid
}

// Comments of the HEAD reflog entries that are new in "after".
function newReflog(b: Repository, a: Repository): string[] {
    let before = b.reflogs["HEAD"]?.entries ?? []
    let after = a.reflogs["HEAD"]?.entries ?? []
    if (before.length === 0) {
        return after.map((e) => e.comment)
    }
    let latest = after.findIndex(
        (e) => e.newOid === before[0].newOid && e.comment === before[0].comment,
    )
    return after
        .slice(0, latest === -1 ? after.length : latest)
        .map((e) => e.comment)
}

// Git commands the player used since the last check.
function newCommands(b: Repository, a: Repository): string[] {
    if (a.commands.length < b.commands.length) {
        return a.commands
    }
    return a.commands.slice(b.commands.length)
}

function countCommands(b: Repository, a: Repository, regex: RegExp): number {
    return newCommands(b, a).filter((c) => regex.test(c)).length
}

function workingDirectoryEntries(repository: Repository): {
    [filename: string]: string
} {
    let entries: {[filename: string]: string} = {}
    for (let entry of repository.workingDirectory.entries) {
        entries[entry.name] = workingDirectoryEntryContent(
            entry.name,
            repository,
        )
    }
    return entries
}

function getContentCount(repository: Repository): {[key: string]: number} {
    let contentCount: {[key: string]: number} = {}
    for (let entry of repository.workingDirectory.entries) {
        let content = workingDirectoryEntryContent(entry.name, repository)
        if (contentCount[content] === undefined) {
            contentCount[content] = 0
        }
        contentCount[content] += 1
    }
    return contentCount
}

function workingDirectoryEntryContent(name: string, repository: Repository) {
    let entry = repository.workingDirectory.entries.find((e) => e.name === name)
    if (entry === undefined) {
        throw new Error(
            `Working directory entry ${name} not found in repository.`,
        )
    }
    if (entry.oid === undefined) {
        return repository.files[entry.name].content
    } else {
        let object = repository.objects[entry.oid]
        if (object === undefined) {
            throw new Error(
                `Object ${entry.oid} referenced by working directory entry ${name} not found in repository.`,
            )
        }
        if (!(object instanceof GitBlob)) {
            throw new Error(
                `Object ${entry.oid} referenced by working directory entry ${name} is not a blob.`,
            )
        }
        return object.content
    }
}

class AchievementProgress {
    constructor(
        public achievement: Achievement,
        public target: number,
        public progress: number,
        public visible: boolean = true,
        public id: string = "",
    ) {}
}

const STORAGE_KEY = "omg.achievements"

// Achievements are remembered in the browser, in the levels and the sandbox.
export function loadUnlocked(): string[] {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")
    } catch (_) {
        return []
    }
}

function saveUnlocked(id: string) {
    let unlocked = loadUnlocked()
    if (!unlocked.includes(id)) {
        unlocked.push(id)
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(unlocked))
        } catch (_) {
            // Storage might be unavailable (private mode), that's fine.
        }
    }
}

export class AchievementTracker {
    public achievementProgresses: AchievementProgress[] = []

    constructor(
        public achievementCompletedCallback: (a: Achievement) => void = (
            _,
        ) => {},
    ) {}

    // A tracker with all achievements, the unlocked ones already completed.
    static withAllAchievements(
        callback: (a: Achievement) => void = (_) => {},
        withBonus = true,
    ): AchievementTracker {
        let tracker = new AchievementTracker(callback)
        let unlocked = loadUnlocked()
        for (let [id, achievement] of Object.entries(getAchievements())) {
            if (!withBonus && bonusAchievements.includes(id)) {
                continue
            }
            tracker.add(achievement, 1, id)
            if (unlocked.includes(id)) {
                let progresses = tracker.achievementProgresses
                progresses[progresses.length - 1].progress = 1
            }
        }
        return tracker
    }

    isComplete(): boolean {
        for (let achievement of this.achievementProgresses) {
            if (achievement.progress < achievement.target) {
                return false
            }
        }
        return true
    }

    // The id is optional: with it, the achievement is remembered.
    add(achievement: Achievement, target: number, id: string = "") {
        if (achievement === undefined) {
            throw new Error("Tried to add an undefined achievement.")
        }
        this.achievementProgresses.push(
            new AchievementProgress(achievement, target, 0, true, id),
        )
    }

    update(before: Repository, after: Repository, others: OtherRepos = []) {
        for (let progress of this.achievementProgresses) {
            let progressBefore = progress.progress
            progress.progress += progress.achievement.check(
                before,
                after,
                others,
            )
            progress.progress = Math.min(progress.progress, progress.target)
            if (
                progress.progress >= progress.target &&
                progressBefore < progress.target
            ) {
                if (progress.id !== "") {
                    saveUnlocked(progress.id)
                }
                this.achievementCompletedCallback(progress.achievement)
            }
        }
    }

    getPoints(): number {
        let points = 0
        for (let progress of this.achievementProgresses) {
            points += progress.progress
        }
        return points
    }
}

export class CardCatalog {
    constructor(
        public name: string,
        public cost: number = 0,
        public cards: CardID[],
    ) {}
}

export function getCardCatalogs(): CardCatalog[] {
    let catalogs = [
        new CardCatalog("File handling", 0, [
            CardID.Create,
            CardID.Append,
            CardID.Move,
            CardID.Copy,
            CardID.Remove,
        ]),
        new CardCatalog("Index", 10, [
            CardID.Add,
            CardID.AddAll,
            CardID.Restore,
            CardID.RestoreAll,
            CardID.RmCached,
        ]),
        new CardCatalog("Commit", 16, [
            CardID.Commit,
            CardID.CommitAll,
            CardID.Branch,
            CardID.Switch,
            CardID.SwitchDetach,
        ]),
        new CardCatalog("Tags", 20, [CardID.Tag, CardID.TagDelete]),
        new CardCatalog("Merge", 26, [CardID.Merge]),
        new CardCatalog("Viewing", 31, [
            CardID.Log,
            CardID.Status,
            CardID.Diff,
            CardID.DiffCached,
        ]),
    ]
    // Put all remaining cards into a "misc" catalog.
    let miscCatalog = new CardCatalog("Misc", 31, [])
    for (let cardID in CardID) {
        if (!catalogs.some((c) => c.cards.includes(cardID as CardID))) {
            miscCatalog.cards.push(cardID as CardID)
        }
    }
    return catalogs.concat(miscCatalog)
}
