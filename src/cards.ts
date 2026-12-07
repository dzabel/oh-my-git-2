import {cloneDeep} from "lodash"
import * as YAML from "yaml"
import {gt, gPlural} from "svelte-i18n-lingui"

export abstract class Card {
    constructor(
        public id: CardID,
        public energy: number,
        public emoji?: string,
    ) {}

    abstract getTitle(): string

    abstract getDescription(): string
}

export class CommandCard extends Card {
    constructor(
        id: CardID,
        energy: number,
        public description: string,
        public command: Command,
        emoji?: string,
    ) {
        super(id, energy, emoji)
    }

    getTitle(): string {
        return (allCards()[this.id] as CommandCard).command.template
    }

    getDescription(): string {
        return (allCards()[this.id] as CommandCard).description
    }
}

export class EffectCard extends Card {
    constructor(
        id: CardID,
        energy: number,
        public name: string,
        public effect: Effect,
        emoji?: string,
    ) {
        super(id, energy, emoji)
    }

    getTitle(): string {
        return (allCards()[this.id] as EffectCard).name
    }

    getDescription(): string {
        let description = this.effect.getDescription()
        return description.charAt(0).toUpperCase() + description.slice(1) + "."
    }
}

class Placeholder {
    constructor(
        public onResolveCallback: (
            placeholder: Placeholder,
            value: string,
        ) => void,
    ) {}

    resolve(value: string) {
        console.log(this)
        this.onResolveCallback(this, value)
    }
}

export class FreeStringPlaceholder extends Placeholder {}

export class FilePlaceholder extends Placeholder {}

export class RefPlaceholder extends Placeholder {}

const placeholderTypes: Record<string, typeof Placeholder> = {
    STRING: FreeStringPlaceholder,
    REF: RefPlaceholder,
    FILE: FilePlaceholder,
}

export class Command {
    placeholders: Placeholder[]
    // The template before this index is filled, so a value that contains a
    // word like "REF" isn't taken for the next placeholder.
    filled = 0
    onResolveCallback: (command: Command) => void = () => {
        console.log("default callback")
    }

    constructor(public template: string) {
        this.placeholders = []
        let regex = new RegExp(Object.keys(placeholderTypes).join("|"), "g")
        template.match(regex)?.forEach((word) => {
            if (Object.keys(placeholderTypes).includes(word)) {
                this.placeholders.push(
                    new placeholderTypes[word](this.fulfill.bind(this)),
                )
            }
        })
    }

    fulfill(placeholder: Placeholder, value: string) {
        console.log(`Fulfilling placeholder`, placeholder, `with ${value}`)
        console.log(placeholder)
        // TODO: Make more elegant
        /*
        if (placeholder instanceof FreeStringPlaceholder) {
            this.template = this.template.replace("STRING", value)
        } else if (placeholder instanceof RefPlaceholder) {
            this.template = this.template.replace("REF", value)
        } else if (placeholder instanceof FilePlaceholder) {
            this.template = this.template.replace("FILE", value)
        } else {
            throw new Error(`Unknown placeholder type: ${placeholder}`)
        }
        */
        // The value is quoted for the shell if needed, so an apostrophe (like
        // in "don't") or a "$" can't break the command. A card that is only
        // a placeholder takes a whole command, which isn't quoted.
        let done = this.template.slice(0, this.filled)
        let rest = this.template.slice(this.filled)
        if (this.template !== "STRING" && !/^[\w.\/@:+-]+$/.test(value)) {
            value = "'" + value.replaceAll("'", "'\\''") + "'"
            rest = rest.replace(/'(STRING|REF|FILE)'/, "$1")
        }
        let match = rest.match(/STRING|REF|FILE/)!
        let end = match.index! + value.length
        rest = rest.replace(/STRING|REF|FILE/, () => value)
        this.template = done + rest
        this.filled = done.length + end

        // Remove placeholder, as it is now resolved.
        this.placeholders.shift()

        console.log(this.placeholders)
        if (this.placeholders.length === 0) {
            console.log(
                `All placeholders resolved, resolving command: ${this.template}`,
            )
            this.onResolveCallback(this)
        }
    }
}

enum Trigger {
    Played,
    Dies,
}

class CardSource {
    constructor(
        public player: boolean,
        public card: Card,
    ) {}
    sourceDescription(): string {
        return this.card.getTitle()
    }
}

abstract class Effect {
    constructor() {}
    abstract getDescription(): string
    abstract apply(battle: Battle, source: CardSource): Promise<void>
}

export enum CardID {
    Joker = "Joker",
    Touch = "Touch",
    Create = "Create",
    Append = "Append",
    Add = "Add",
    AddAll = "AddAll",
    Remove = "Remove",
    RmCached = "RmCached",
    Restore = "Restore",
    RestoreAll = "RestoreAll",
    RestoreS = "RestoreS",
    RestoreStaged = "RestoreStaged",
    RestoreStagedS = "RestoreStagedS",
    Commit = "Commit",
    CommitAll = "CommitAll",
    Copy = "Copy",
    Move = "Move",
    GitMove = "GitMove",
    Branch = "Branch",
    Tag = "Tag",
    TagDelete = "TagDelete",
    Switch = "Switch",
    SwitchDetach = "SwitchDetach",
    //Checkout = "Checkout",
    Stash = "Stash",
    StashPop = "StashPop",
    Merge = "Merge",
    Log = "Log",
    Status = "Status",
    Diff = "Diff",
    DiffCached = "DiffCached",
    CommitAuto = "CommitAuto",
    Init = "Init",
    Clone = "Clone",
    ConfigName = "ConfigName",
    ConfigEmail = "ConfigEmail",
    SwitchCreate = "SwitchCreate",
    BranchForce = "BranchForce",
    BranchDelete = "BranchDelete",
    BranchDeleteForce = "BranchDeleteForce",
    CommitAmend = "CommitAmend",
    MergeAbort = "MergeAbort",
    Rebase = "Rebase",
    RebaseContinue = "RebaseContinue",
    RebaseAbort = "RebaseAbort",
    RebaseInteractive = "RebaseInteractive",
    CherryPick = "CherryPick",
    Revert = "Revert",
    Reset = "Reset",
    ResetSoft = "ResetSoft",
    ResetHard = "ResetHard",
    Reflog = "Reflog",
    Fetch = "Fetch",
    FetchPrune = "FetchPrune",
    Pull = "Pull",
    Push = "Push",
    PushUpstream = "PushUpstream",
    PushForceWithLease = "PushForceWithLease",
    PushTags = "PushTags",
    StashList = "StashList",
    StashApply = "StashApply",
    StashDrop = "StashDrop",
    StashClear = "StashClear",
    StashBranch = "StashBranch",
    BisectStart = "BisectStart",
    BisectGood = "BisectGood",
    BisectBad = "BisectBad",
    BisectReset = "BisectReset",
    BisectRun = "BisectRun",
    BisectSkip = "BisectSkip",
    CommitFixup = "CommitFixup",
    RebaseAutosquash = "RebaseAutosquash",
    RebaseOnto = "RebaseOnto",
    CherryPickX = "CherryPickX",
    RevertMerge = "RevertMerge",
    Fsck = "Fsck",
    StashApplyHash = "StashApplyHash",
    WorktreeAdd = "WorktreeAdd",
    BranchNamed = "BranchNamed",
    TagNamed = "TagNamed",
}

// The card names used in the level files (like in the original game).
export const levelCards: Record<string, CardID> = {
    "file-new": CardID.Touch,
    "file-delete": CardID.Remove,
    "file-rename": CardID.Move,
    "file-copy": CardID.Copy,
    init: CardID.Init,
    clone: CardID.Clone,
    "config-name": CardID.ConfigName,
    "config-email": CardID.ConfigEmail,
    add: CardID.Add,
    "rm-cached": CardID.RmCached,
    restore: CardID.Restore,
    "restore-staged": CardID.RestoreStaged,
    "restore-source": CardID.RestoreS,
    "reset-file": CardID.RestoreStaged,
    commit: CardID.Commit,
    "commit-a": CardID.CommitAll,
    "commit-auto": CardID.CommitAuto,
    "commit-amend": CardID.CommitAmend,
    status: CardID.Status,
    log: CardID.Log,
    diff: CardID.Diff,
    "diff-staged": CardID.DiffCached,
    branch: CardID.BranchNamed,
    "branch-force": CardID.BranchForce,
    "branch-delete": CardID.BranchDelete,
    "branch-delete-force": CardID.BranchDeleteForce,
    switch: CardID.Switch,
    "switch-create": CardID.SwitchCreate,
    "switch-detach": CardID.SwitchDetach,
    merge: CardID.Merge,
    "merge-abort": CardID.MergeAbort,
    rebase: CardID.Rebase,
    "rebase-continue": CardID.RebaseContinue,
    "rebase-abort": CardID.RebaseAbort,
    "rebase-interactive": CardID.RebaseInteractive,
    "cherry-pick": CardID.CherryPick,
    revert: CardID.Revert,
    reset: CardID.Reset,
    "reset-soft": CardID.ResetSoft,
    "reset-hard": CardID.ResetHard,
    reflog: CardID.Reflog,
    fetch: CardID.Fetch,
    "fetch-prune": CardID.FetchPrune,
    pull: CardID.Pull,
    push: CardID.Push,
    "push-upstream": CardID.PushUpstream,
    "push-force-with-lease": CardID.PushForceWithLease,
    "push-tags": CardID.PushTags,
    stash: CardID.Stash,
    "stash-list": CardID.StashList,
    "stash-pop": CardID.StashPop,
    "stash-apply": CardID.StashApply,
    "stash-drop": CardID.StashDrop,
    "stash-clear": CardID.StashClear,
    "stash-branch": CardID.StashBranch,
    tag: CardID.TagNamed,
    "tag-delete": CardID.TagDelete,
    "bisect-start": CardID.BisectStart,
    "bisect-good": CardID.BisectGood,
    "bisect-bad": CardID.BisectBad,
    "bisect-reset": CardID.BisectReset,
    "bisect-run": CardID.BisectRun,
    "bisect-skip": CardID.BisectSkip,
    "commit-fixup": CardID.CommitFixup,
    "rebase-autosquash": CardID.RebaseAutosquash,
    "rebase-onto": CardID.RebaseOnto,
    "cherry-pick-x": CardID.CherryPickX,
    "revert-merge": CardID.RevertMerge,
    fsck: CardID.Fsck,
    "stash-apply-hash": CardID.StashApplyHash,
    "worktree-add": CardID.WorktreeAdd,
}

function allCards(): Record<CardID, Card> {
    return {
        //new CommandCard(gt`Init`, 0, new Command("git init")),
        [CardID.Touch]: new CommandCard(
            CardID.Touch,
            0,
            gt`Create an empty file in the working directory.`,
            new Command("touch STRING"),
        ),
        [CardID.Create]: new CommandCard(
            CardID.Create,
            0,
            gt`Create a new file in the working directory.`,
            new Command("echo $RANDOM > $RANDOM"),
        ),
        [CardID.Append]: new CommandCard(
            CardID.Append,
            0,
            gt`Append a random string to a file in the working directory.`,
            new Command("echo $RANDOM >> FILE"),
        ),
        [CardID.Joker]: new CommandCard(
            CardID.Joker,
            4,
            gt`Joker! Run an arbitrary command.`,
            new Command("STRING"),
            "🃏",
        ),
        [CardID.Add]: new CommandCard(
            CardID.Add,
            1,
            gt`Copy a file from the working directory to the index.`,
            new Command("git add FILE"),
        ),
        [CardID.AddAll]: new CommandCard(
            CardID.AddAll,
            2,
            gt`Copy all files from the working directory to the index.`,
            new Command("git add ."),
        ),
        [CardID.Remove]: new CommandCard(
            CardID.Remove,
            0,
            gt`Remove a file in the working directory.`,
            new Command("rm FILE"),
        ),
        [CardID.RmCached]: new CommandCard(
            CardID.RmCached,
            0,
            gt`Remove a file from the index.`,
            new Command("git rm --cached FILE"),
        ),
        [CardID.Restore]: new CommandCard(
            CardID.Restore,
            2,
            gt`Copy a file from the index to the working directory.`,
            new Command("git restore FILE"),
        ),
        [CardID.RestoreAll]: new CommandCard(
            CardID.RestoreAll,
            3,
            gt`Copy all files from the index to the working directory.`,
            new Command("git restore ."),
        ),
        [CardID.RestoreS]: new CommandCard(
            CardID.RestoreS,
            2,
            gt`Copy a file from the specified commit to the working directory.`,
            new Command("git restore -s REF FILE"),
        ),
        [CardID.RestoreStaged]: new CommandCard(
            CardID.RestoreStaged,
            2,
            gt`Copy a file from the HEAD commit to the index.`,
            new Command("git restore --staged FILE"),
        ),
        [CardID.RestoreStagedS]: new CommandCard(
            CardID.RestoreStagedS,
            2,
            gt`Copy a file from the specified commit to the index.`,
            new Command("git restore --staged -s REF FILE"),
        ),
        [CardID.Commit]: new CommandCard(
            CardID.Commit,
            2,
            gt`Commit`,
            new Command("git commit -m 'Commit'"),
        ),
        [CardID.CommitAll]: new CommandCard(
            CardID.CommitAll,
            3,
            gt`Add changed files to the index and commit.`,
            new Command("git commit -a -m 'Commit'"),
        ),
        [CardID.Copy]: new CommandCard(
            CardID.Copy,
            3,
            gt`Make a copy a file.`,
            new Command("cp FILE STRING"),
        ),
        [CardID.Move]: new CommandCard(
            CardID.Move,
            3,
            gt`Rename a file.`,
            new Command("mv FILE STRING"),
        ),
        [CardID.GitMove]: new CommandCard(
            CardID.GitMove,
            3,
            gt`Move a file from one file to another in both the working directory and index.`,
            new Command("git mv FILE FILE"),
        ),
        [CardID.Stash]: new CommandCard(
            CardID.Stash,
            1,
            gt`Convert working directory and index into stash commits. Then, reset them to the HEAD commit.`,
            new Command("git stash -u"),
        ),
        [CardID.StashPop]: new CommandCard(
            CardID.StashPop,
            0,
            gt`Merge the last working directory stash commit into the working directory.`,
            new Command("git stash pop"),
        ),
        [CardID.Branch]: new CommandCard(
            CardID.Branch,
            0,
            gt`Create a new branch at the HEAD commit.`,
            new Command("git branch $RANDOM"),
        ),
        [CardID.Tag]: new CommandCard(
            CardID.Tag,
            0,
            gt`Create a new tag at the HEAD commit.`,
            new Command("git tag $RANDOM"),
        ),
        [CardID.TagDelete]: new CommandCard(
            CardID.TagDelete,
            0,
            gt`Delete a tag.`,
            new Command("git tag -d REF"),
        ),
        [CardID.Switch]: new CommandCard(
            CardID.Switch,
            1,
            gt`Set HEAD to a branch, and reset the working directory and index to that commit.`,
            new Command("git switch REF"),
        ),
        [CardID.SwitchDetach]: new CommandCard(
            CardID.SwitchDetach,
            1,
            gt`Set HEAD to a commit, and reset the working directory and index to that commit.`,
            new Command("git switch --detach REF"),
        ),
        /*[CardID.Checkout]: new CommandCard(
            CardID.Checkout,
            1,
            gt`Checkout`,
            new Command("git checkout -f REF"),
        ),*/
        [CardID.Merge]: new CommandCard(
            CardID.Merge,
            2,
            gt`Merge the specified commit into the current HEAD commit, and set index and working directory to the result. Does nothing if the specified commit is already an ancestor of HEAD.`,
            new Command("git merge REF"),
        ),
        [CardID.Log]: new CommandCard(
            CardID.Log,
            0,
            gt`Show the commit history starting at HEAD.`,
            new Command("git log"),
        ),
        [CardID.Status]: new CommandCard(
            CardID.Status,
            0,
            gt`Show the status of the working directory and index.`,
            new Command("git status"),
        ),
        [CardID.Diff]: new CommandCard(
            CardID.Diff,
            0,
            gt`Show the difference between the working directory and index.`,
            new Command("git diff"),
        ),
        [CardID.DiffCached]: new CommandCard(
            CardID.DiffCached,
            0,
            gt`Show the difference between the index and the HEAD commit.`,
            new Command("git diff --cached"),
        ),
        [CardID.CommitAuto]: new CommandCard(
            CardID.CommitAuto,
            0,
            gt`Add all changes to the index, and make a commit with your message.`,
            new Command("git add . && git commit -m 'STRING'"),
        ),
        [CardID.Init]: new CommandCard(
            CardID.Init,
            0,
            gt`Create a new, empty Git repository in the current directory.`,
            new Command("git init"),
        ),
        [CardID.Clone]: new CommandCard(
            CardID.Clone,
            0,
            gt`Copy a repository, including its whole history, into the current directory.`,
            new Command("git clone ../STRING ."),
        ),
        [CardID.ConfigName]: new CommandCard(
            CardID.ConfigName,
            0,
            gt`Tell Git your name. It is stored in every commit you make.`,
            new Command("git config --global user.name 'STRING'"),
        ),
        [CardID.ConfigEmail]: new CommandCard(
            CardID.ConfigEmail,
            0,
            gt`Tell Git your email address. It is stored in every commit you make.`,
            new Command("git config --global user.email 'STRING'"),
        ),
        [CardID.SwitchCreate]: new CommandCard(
            CardID.SwitchCreate,
            0,
            gt`Create a new branch at the HEAD commit, and switch to it.`,
            new Command("git switch -c STRING"),
        ),
        [CardID.BranchForce]: new CommandCard(
            CardID.BranchForce,
            0,
            gt`Move an existing branch to the HEAD commit.`,
            new Command("git branch -f REF HEAD"),
        ),
        [CardID.BranchDelete]: new CommandCard(
            CardID.BranchDelete,
            0,
            gt`Delete a branch. Git refuses if its commits are not merged yet.`,
            new Command("git branch -d REF"),
        ),
        [CardID.BranchDeleteForce]: new CommandCard(
            CardID.BranchDeleteForce,
            0,
            gt`Delete a branch, even if its commits are not merged. Careful!`,
            new Command("git branch -D REF"),
        ),
        [CardID.CommitAmend]: new CommandCard(
            CardID.CommitAmend,
            0,
            gt`Replace the last commit with a new one, including the changes in the index.`,
            new Command("git commit --amend --no-edit"),
        ),
        [CardID.MergeAbort]: new CommandCard(
            CardID.MergeAbort,
            0,
            gt`Stop a merge with conflicts, and go back to the state before.`,
            new Command("git merge --abort"),
        ),
        [CardID.Rebase]: new CommandCard(
            CardID.Rebase,
            0,
            gt`Copy the commits of the current branch on top of another commit.`,
            new Command("git rebase REF"),
        ),
        [CardID.RebaseContinue]: new CommandCard(
            CardID.RebaseContinue,
            0,
            gt`Continue a rebase after you resolved a conflict.`,
            new Command("git -c core.editor=true rebase --continue"),
        ),
        [CardID.RebaseAbort]: new CommandCard(
            CardID.RebaseAbort,
            0,
            gt`Stop a rebase, and go back to the state before.`,
            new Command("git rebase --abort"),
        ),
        [CardID.RebaseInteractive]: new CommandCard(
            CardID.RebaseInteractive,
            0,
            gt`Rebase interactively: reorder, change or drop commits in an editor.`,
            new Command("git rebase -i REF"),
        ),
        [CardID.CherryPick]: new CommandCard(
            CardID.CherryPick,
            0,
            gt`Copy the changes of a commit on top of HEAD.`,
            new Command("git cherry-pick REF"),
        ),
        [CardID.Revert]: new CommandCard(
            CardID.Revert,
            0,
            gt`Make a new commit that undoes the changes of a commit.`,
            new Command("git revert --no-edit REF"),
        ),
        [CardID.Reset]: new CommandCard(
            CardID.Reset,
            0,
            gt`Move the current branch to a commit. Keep the changes in the working directory.`,
            new Command("git reset REF"),
        ),
        [CardID.ResetSoft]: new CommandCard(
            CardID.ResetSoft,
            0,
            gt`Move the current branch to a commit. Keep the changes in the index.`,
            new Command("git reset --soft REF"),
        ),
        [CardID.ResetHard]: new CommandCard(
            CardID.ResetHard,
            0,
            gt`Move the current branch to a commit, and throw away all uncommitted changes. Careful!`,
            new Command("git reset --hard REF"),
        ),
        [CardID.Reflog]: new CommandCard(
            CardID.Reflog,
            0,
            gt`Show where HEAD has been before. Helps to find lost commits.`,
            new Command("git reflog"),
        ),
        [CardID.Fetch]: new CommandCard(
            CardID.Fetch,
            0,
            gt`Get the new commits from all remotes, without changing your branches.`,
            new Command("git fetch --all"),
        ),
        [CardID.FetchPrune]: new CommandCard(
            CardID.FetchPrune,
            0,
            gt`Get the new commits, and remove remote branches that were deleted on the remote.`,
            new Command("git fetch --all --prune"),
        ),
        [CardID.Pull]: new CommandCard(
            CardID.Pull,
            0,
            gt`Get the new commits from the remote, and merge them into the current branch.`,
            new Command("git pull"),
        ),
        [CardID.Push]: new CommandCard(
            CardID.Push,
            0,
            gt`Send the commits of the current branch to the remote.`,
            new Command("git push"),
        ),
        [CardID.PushUpstream]: new CommandCard(
            CardID.PushUpstream,
            0,
            gt`Send the current branch to the remote "origin", and remember the connection.`,
            new Command("git push -u origin HEAD"),
        ),
        [CardID.PushForceWithLease]: new CommandCard(
            CardID.PushForceWithLease,
            0,
            gt`Overwrite the branch on the remote - but only if nobody else changed it in the meantime.`,
            new Command("git push --force-with-lease"),
        ),
        [CardID.PushTags]: new CommandCard(
            CardID.PushTags,
            0,
            gt`Send all tags to the remote.`,
            new Command("git push --tags"),
        ),
        [CardID.StashList]: new CommandCard(
            CardID.StashList,
            0,
            gt`Show the list of stashed changes.`,
            new Command("git stash list"),
        ),
        [CardID.StashApply]: new CommandCard(
            CardID.StashApply,
            0,
            gt`Apply the last stashed changes, but keep them in the stash.`,
            new Command("git stash apply"),
        ),
        [CardID.StashDrop]: new CommandCard(
            CardID.StashDrop,
            0,
            gt`Throw away the last stashed changes.`,
            new Command("git stash drop"),
        ),
        [CardID.StashClear]: new CommandCard(
            CardID.StashClear,
            0,
            gt`Throw away all stashed changes.`,
            new Command("git stash clear"),
        ),
        [CardID.StashBranch]: new CommandCard(
            CardID.StashBranch,
            0,
            gt`Create a new branch from the last stashed changes.`,
            new Command("git stash branch STRING"),
        ),
        [CardID.BisectStart]: new CommandCard(
            CardID.BisectStart,
            0,
            gt`Start a search for the commit that broke something.`,
            new Command("git bisect start"),
        ),
        [CardID.BisectGood]: new CommandCard(
            CardID.BisectGood,
            0,
            gt`Mark the current commit as good (without the problem).`,
            new Command("git bisect good"),
        ),
        [CardID.BisectBad]: new CommandCard(
            CardID.BisectBad,
            0,
            gt`Mark the current commit as bad (with the problem).`,
            new Command("git bisect bad"),
        ),
        [CardID.BisectReset]: new CommandCard(
            CardID.BisectReset,
            0,
            gt`End the search, and go back to where you started.`,
            new Command("git bisect reset"),
        ),
        [CardID.BisectRun]: new CommandCard(
            CardID.BisectRun,
            0,
            gt`Let a test script decide which commits are good or bad.`,
            new Command("git bisect run sh FILE"),
        ),
        [CardID.BisectSkip]: new CommandCard(
            CardID.BisectSkip,
            0,
            gt`Skip the current commit, if it can't be tested.`,
            new Command("git bisect skip"),
        ),
        [CardID.CommitFixup]: new CommandCard(
            CardID.CommitFixup,
            0,
            gt`Commit the changes in the index as a fix for an older commit.`,
            new Command("git commit --fixup REF"),
        ),
        [CardID.RebaseAutosquash]: new CommandCard(
            CardID.RebaseAutosquash,
            0,
            gt`Rebase interactively, and squash all fixup commits into the commits they fix.`,
            new Command("git rebase -i --autosquash REF"),
        ),
        [CardID.RebaseOnto]: new CommandCard(
            CardID.RebaseOnto,
            0,
            gt`Copy the commits between two refs on top of another commit: --onto NEW OLD BRANCH.`,
            new Command("git rebase --onto REF REF REF"),
        ),
        [CardID.CherryPickX]: new CommandCard(
            CardID.CherryPickX,
            0,
            gt`Copy the changes of a commit on top of HEAD, and note where they came from.`,
            new Command("git cherry-pick -x REF"),
        ),
        [CardID.RevertMerge]: new CommandCard(
            CardID.RevertMerge,
            0,
            gt`Make a new commit that undoes a merge, and keeps its first parent.`,
            new Command("git revert --no-edit -m 1 REF"),
        ),
        [CardID.Fsck]: new CommandCard(
            CardID.Fsck,
            0,
            gt`Check the repository, and list the "dangling" objects that no ref points to.`,
            new Command("git fsck"),
        ),
        [CardID.StashApplyHash]: new CommandCard(
            CardID.StashApplyHash,
            0,
            gt`Apply the stashed changes of a commit, given by its hash.`,
            new Command("git stash apply STRING"),
        ),
        [CardID.WorktreeAdd]: new CommandCard(
            CardID.WorktreeAdd,
            0,
            gt`Check out a branch in a second folder next to this one.`,
            new Command("git worktree add ../STRING REF"),
        ),
        [CardID.BranchNamed]: new CommandCard(
            CardID.BranchNamed,
            0,
            gt`Create a new branch at the HEAD commit.`,
            new Command("git branch STRING"),
        ),
        [CardID.TagNamed]: new CommandCard(
            CardID.TagNamed,
            0,
            gt`Create a new tag at the HEAD commit.`,
            new Command("git tag STRING"),
        ),
    }
}

function randomCardID(): CardID {
    const enumValues = Object.values(allCards())
    return randomPick(enumValues).id
}

function randomCard(): Card {
    return buildCard(randomCardID())
}

export function buildCard(id: CardID): Card {
    return cloneDeep(allCards()[id])
}

function randomPick<T>(array: T[], clone = false): T {
    const thing = array[Math.floor(Math.random() * array.length)]
    if (clone) {
        return cloneDeep(thing)
    } else {
        return thing
    }
}

// https://stackoverflow.com/a/12646864/248734
function shuffle(array: any[]) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[array[i], array[j]] = [array[j], array[i]]
    }
}

export class SideEffect {}

export class CommandSideEffect extends SideEffect {
    constructor(public command: string) {
        super()
    }
}

export class SyncGameToDiskSideEffect extends SideEffect {}

export class BattleUpdatedSideEffect extends SideEffect {}

// Hm.
export class Win {}

type AdventureState = Battle | Decision | Adventure | Win

//I'm going on an adventure!
export class Adventure {
    deck: Card[] = []
    //battle: Battle
    state: AdventureState | null

    path: AdventureEvent[]
    currentEvent: AdventureEvent | null = null

    constructor(public onNextEvent: (e: AdventureState | null) => void) {
        let cards: CardID[] = []

        this.deck = cards.map((id) => buildCard(id))

        //let deckSize = 15
        //for (let i = 0; i < deckSize; i++) {
        //    this.deck.push(randomCard())
        //}

        //for (let card of Object.values(allCards())) {
        //  this.deck.push(cloneDeep(card))
        //}

        this.path = [new BattleEvent()]

        this.state = this
    }

    openPath() {
        this.state = this
        this.onNextEvent(this.state)
    }

    enterNextEvent() {
        if (this.currentEvent === null) {
            this.currentEvent = this.path[0]
            this.enterEvent(this.currentEvent)
        } else {
            if (this.currentEvent === this.path[this.path.length - 1]) {
                alert("You are a beautiful aweome person and you win!")
                return
            }
            this.enterEvent(this.path[this.path.indexOf(this.currentEvent) + 1])
        }
    }

    enterEvent(event: AdventureEvent) {
        this.currentEvent = event
        if (this.currentEvent instanceof BattleEvent) {
            this.state = new Battle(this.deck, (won) => {
                if (won) {
                    this.openPath()
                } else {
                    alert("GAME OVER")
                }
            })
        } else if (this.currentEvent instanceof CardRemovalEvent) {
            this.startCardRemovalEvent()
        } else if (this.currentEvent instanceof WinEvent) {
            this.state = new Win()
        } else {
            throw new Error(`Unknown event type: ${this.currentEvent}`)
        }
        this.onNextEvent(this.state)
    }

    startCardRemovalEvent() {
        this.state = new Decision(
            gt`You may remove a card from your deck!`,
            this.deck.map((card) => [card]),
            (cards) => {
                this.deck = this.deck.filter((c) => !cards.includes(c))
                this.openPath()
            },
        )
    }
}

export class Decision {
    constructor(
        public message: string,
        public choices: Card[][],
        public onChoice: (cards: Card[]) => void,
    ) {}

    choose(cards: Card[]) {
        this.onChoice(cards)
    }
}

export class AdventureEvent {}

export class BattleEvent extends AdventureEvent {
    constructor() {
        super()
    }
}

export class NewCardEvent extends AdventureEvent {
    constructor() {
        super()
    }
}

export class CardRemovalEvent extends AdventureEvent {
    constructor() {
        super()
    }
}

export class WinEvent extends AdventureEvent {
    constructor() {
        super()
    }
}

export class BattleState {}

export class PlayerTurnState extends BattleState {}

export class WaitingState extends BattleState {}

export class RequirePlaceholderState extends BattleState {
    constructor(public placeholders: Placeholder[]) {
        super()
    }

    currentPlaceholder(): Placeholder {
        return this.placeholders[0]
    }

    resolveNext(value: string) {
        this.currentPlaceholder().resolve(value)
    }
}

export type CommandResult = {
    exit_code: number
    output: string
}

export enum LogType {
    Normal,
    Error,
}

export class Battle {
    state: BattleState
    onSideeffectCallback: (sideEffect: SideEffect) => Promise<void> =
        async () => {}
    onHiddenCommandCallback:
        | undefined
        | ((command: string) => Promise<CommandResult>)

    eventLog: [string, LogType][] = []

    health = 20
    energy = 10
    maxEnergy = 1

    enemyHealth = 20

    drawPile: Card[] = []
    hand: Card[] = []
    discardPile: Card[] = []
    activeCard?: Card

    constructor(
        deck: Card[],
        public onBattleFinished: (won: boolean) => void,
    ) {
        //for (let i = 0; i < deckSize; i++) {
        //    this.drawPile.push(randomPick(templates, true))
        //}
        for (let card of deck) {
            this.drawPile.push(card)
        }
        shuffle(this.drawPile)

        this.state = new PlayerTurnState()
    }

    async devSetup() {
        //this.slots[0] = buildCard(CardID.TimeSnail) as CreatureCard
        //this.slots[1] = buildCard(CardID.GraphGnome) as CreatureCard
        await this.sideeffect(new SyncGameToDiskSideEffect())
        console.log("sync done")
        console.log(await this.runHiddenCommand("ls"))
        await this.runCommand(
            new Command(
                "git commit --allow-empty -m 'Empty';git branch second;git add 1; git commit -m'Snail'; git tag test;git switch second;mv 2 1;git add 1; git commit -m'Gnome'",
            ),
        )
    }

    log(event: string, type: LogType = LogType.Normal) {
        this.eventLog.push([event, type])
    }

    onSideEffect(callback: (sideEffect: SideEffect) => Promise<void>) {
        this.onSideeffectCallback = callback
    }

    onHiddenCommand(callback: (command: string) => Promise<CommandResult>) {
        this.onHiddenCommandCallback = callback
    }

    async runHiddenCommand(command: string): Promise<CommandResult> {
        if (this.onHiddenCommandCallback) {
            this.state = new WaitingState()
            this.sideeffect(new BattleUpdatedSideEffect())
            let result = await this.onHiddenCommandCallback(command)
            this.state = new PlayerTurnState()
            this.sideeffect(new BattleUpdatedSideEffect())
            return result
        } else {
            throw new Error(`No hidden command callback set to run ${command}`)
        }
    }

    async sideeffect(sideEffect: SideEffect) {
        if (sideEffect instanceof CommandSideEffect) {
            this.log(gt`Running "${sideEffect.command}"`)
            let result = await this.runHiddenCommand(sideEffect.command)
            this.log(`Output was: ${result}`)
        } else {
            await this.onSideeffectCallback(sideEffect)
        }
    }

    async playCard(card: CommandCard) {
        this.activeCard = card

        let command = new Command(card.command.template)
        try {
            await this.runCommand(command)
            //this.energy -= card.energy
            this.log(gt`Played ${card.getTitle()}.`)
        } catch (_) {
            // Playing the card failed.
            this.activeCard = undefined
        }
    }

    runCommand(command: Command): Promise<CommandResult> {
        console.log("runCommand called", command)
        return new Promise((resolve, reject) => {
            command.onResolveCallback = async () => {
                this.log(gt`Running "${command.template}"`)
                let result = await this.runHiddenCommand(command.template)
                if (result.exit_code === 0) {
                    resolve(result)
                } else {
                    this.log(
                        gt`Command failed: ${result.output}`,
                        LogType.Error,
                    )
                    reject(result)
                }
                this.state = new PlayerTurnState()
            }
            if (command.placeholders.length === 0) {
                command.onResolveCallback(command)
            } else {
                this.state = new RequirePlaceholderState(command.placeholders)
                this.sideeffect(new BattleUpdatedSideEffect())
                console.log("set state to", this.state)
            }
        })
    }

    async autoCommit() {
        this.log(gt`Automatically creating a commit.`)
        try {
            await this.runCommand(
                new Command("git commit -m'Automatic commit'"),
            )
        } catch (_) {
            // Do nothing.
        }
    }

    cancelAction() {
        this.activeCard = undefined
        this.state = new PlayerTurnState()
    }

    discardHandCard(_: number) {
        // Don't discard cards for now.
        /*
        if (i < 0 || i >= this.hand.length) {
            throw new Error(`Invalid hand index: ${i}`)
        }
        if (this.activeCard === this.hand[i]) {
            this.activeCard = undefined
        }
        const card = this.hand.splice(i, 1)[0]
        this.discardPile.push(card)
        */
    }
}
