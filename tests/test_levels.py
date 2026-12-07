#!/usr/bin/env python3
"""Checks all levels of Oh My Git! without starting the browser.

For every level listed in the `sequence` files, this script mirrors what
src/levels/engine.ts does in the Linux VM:

  * create one Git repository per repo name ("yours", "friend", ...), add the
    other repositories as remotes, and run the [setup] sections,
  * evaluate the [win] conditions: right after the setup, the level must not
    be solved already,
  * if the level has a [solution] section, run it in the "yours" repository
    and check that all win conditions are met afterwards.

Inside a [solution], call `omg_tick` to run the [actions] and the [win]
checks of all repositories (in the game, both run after every command of the
player - some win checks leave marker files behind).

It also checks the German translation: every level needs `title:de` and
`[description:de]`, and every goal description (`# ...` in a [win] section)
needs a `#de: ...` line below it. The same is checked for [cli] and
[congrats], if they exist.

Levels can have their files in German ([setup:de], [solution:de]). The player
can switch the language during a level, and the files stay as they are. So
these levels are checked with every combination: the setup in one language,
the solution (and $OMG_LANG for the [actions]) in another.

The scripts run with `sh` (set OMG_SHELL to change it). The VM in the
browser only has BusyBox `sh`, so run this in a container that has the same:

    tests/run-level-tests.sh [chapter/level ...]

Usage: tests/test_levels.py [chapter/level ...]
"""

import os
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LEVELS = os.path.join(ROOT, "levels")
LANGUAGES = ["de"]
SHELL = os.environ.get("OMG_SHELL", "sh")
GITCONFIG = os.path.join(ROOT, "src", "levels", "gitconfig")


def parse(path):
    """Same logic as helpers.parse() in scenes/helpers.gd."""
    result = {}
    section = None
    section_re = re.compile(r"^\[(.*)\]$")
    assignment_re = re.compile(r"^([a-z ]+(:[a-z]+)? *)=(.*)$")
    with open(path, encoding="utf-8") as f:
        text = f.read()
    for line in text.split("\n"):
        if line[:1] == ";":
            continue
        m = section_re.search(line)
        if m:
            section = m.group(1)
            result[section] = ""
            continue
        m = assignment_re.search(line)
        if m:
            result[m.group(1).strip()] = m.group(3).strip()
            continue
        if section:
            result[section] += line + "\n"
    return {k: v.strip() for k, v in result.items()}


def repo_of(key, prefix):
    rest = key[len(prefix):]
    if rest.startswith(" "):
        return rest.strip()
    return "yours"


def win_conditions(body):
    """Returns a list of (description, translations, commands)."""
    conditions = []
    desc = "Complete the goal of this level"
    translations = {}
    commands = {}
    order = []
    for line in body.split("\n"):
        if line.startswith("#"):
            m = re.match(r"^#([a-z]{2}):(.*)$", line)
            if m:
                translations.setdefault(desc, {})[m.group(1)] = m.group(2).strip()
            else:
                desc = line[1:].strip()
        else:
            if desc not in commands:
                commands[desc] = ""
                order.append(desc)
            commands[desc] += line + "\n"
    for d in order:
        conditions.append((d, translations.get(d, {}), commands[d]))
    return conditions


class LevelRun:
    def __init__(self, path, setup_lang="en", lang="en"):
        self.path = path
        self.config = parse(path)
        self.setup_lang = setup_lang
        self.tmp = tempfile.mkdtemp(prefix="omg-test-")
        self.home = os.path.join(self.tmp, "home")
        os.makedirs(os.path.join(self.home, "bin"))
        shutil.copy(GITCONFIG, os.path.join(self.home, ".gitconfig"))
        # Stand-ins for the helper scripts of the game.
        self._script("hint", '#!/bin/sh\necho "HINT: $*" >&2\n')
        self._script("fake-editor", "#!/bin/sh\nexit 0\n")
        self.env = dict(os.environ)
        self.env.update({
            "HOME": self.home,
            "PATH": os.path.join(self.home, "bin") + ":" + os.environ["PATH"],
            "GIT_EDITOR": "true",
            "GIT_SEQUENCE_EDITOR": "true",
            "OMG_LANG": lang,
            "LC_ALL": "C",
        })
        self.repos = {}
        self.lang = lang
        for key in self.config:
            if ":" in key:
                continue
            for prefix in ("setup", "win", "actions"):
                if key.startswith(prefix) and (key == prefix or key[len(prefix)] == " "):
                    self.repos.setdefault(repo_of(key, prefix), {})
        for name in self.repos:
            self.repos[name]["path"] = os.path.join(self.tmp, "repos", name)

    def _script(self, name, content):
        p = os.path.join(self.home, "bin", name)
        with open(p, "w") as f:
            f.write(content)
        os.chmod(p, 0o755)

    def sh(self, cwd, script, check=False):
        r = subprocess.run([SHELL, "-c", script], cwd=cwd, env=self.env,
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                           text=True, timeout=60)
        if check and r.returncode != 0:
            raise RuntimeError("command failed in %s:\n%s\n--- output:\n%s" % (cwd, script, r.stdout))
        return r

    def construct(self):
        for name, repo in self.repos.items():
            os.makedirs(repo["path"])
            self.sh(repo["path"], "git init -q && git symbolic-ref HEAD refs/heads/main", check=True)
            for other, orepo in self.repos.items():
                if other != name:
                    self.sh(repo["path"], "git remote add %s '%s'" % (other, orepo["path"]), check=True)
        for name, repo in self.repos.items():
            key = "setup" if name == "yours" else "setup " + name
            if key not in self.config and name == "yours" and "setup yours" in self.config:
                key = "setup yours"
            script = self.config.get(key + ":" + self.setup_lang, self.config.get(key, ""))
            # Like in the game, errors in the setup don't abort the setup, but
            # we want to know about them: run with -e semantics per line is too
            # strict for some levels, so only report a non-zero exit code of
            # the whole script.
            r = self.sh(repo["path"], script)
            if r.returncode != 0:
                raise RuntimeError("setup of repo '%s' exited with %d:\n%s" % (name, r.returncode, r.stdout))

    def tick_script(self):
        lines = ["omg_tick() {"]
        for name, repo in self.repos.items():
            key = "actions" if name == "yours" else "actions " + name
            body = self.config.get(key, "")
            if body:
                lines.append("( cd '%s' && actions() { %s\n}; actions >/dev/null 2>&1 || true )" % (repo["path"], body))
        for name, repo in self.repos.items():
            key = "win" if name == "yours" else "win " + name
            for _, _, commands in win_conditions(self.config.get(key, "")):
                if not commands.strip():
                    continue
                lines.append("( cd '%s' && win() { %s\n}; win >/dev/null 2>&1 || true )" % (repo["path"], commands))
        lines.append(":")
        lines.append("}")
        return "\n".join(lines) + "\n"

    def check_win(self):
        self.sh(self.tmp, self.tick_script() + "omg_tick")
        states = {}
        for name, repo in self.repos.items():
            key = "win" if name == "yours" else "win " + name
            if key not in self.config and name == "yours":
                key = "win yours"
            if key not in self.config:
                continue
            for desc, _, commands in win_conditions(self.config[key]):
                r = self.sh(repo["path"], "win() { %s\n}; win 2>/dev/null >/dev/null && echo yes || echo no" % commands)
                states["%s: %s" % (name, desc)] = r.stdout == "yes\n"
        return states

    def solve(self):
        solution = self.config.get("solution:" + self.lang, self.config["solution"])
        script = self.tick_script() + "set -e\n" + solution + "\nomg_tick\n"
        r = self.sh(self.repos["yours"]["path"], script)
        if r.returncode != 0:
            raise RuntimeError("solution failed:\n%s" % r.stdout)

    def cleanup(self):
        shutil.rmtree(self.tmp, ignore_errors=True)


KNOWN_KEYS = re.compile(r"^(title|cards|achievements|description|cli|congrats|solution)(:[a-z]{2})?$|^(win|actions)( [a-z-]+)?$|^setup( [a-z-]+)?(:[a-z]{2})?$")


def check_keys(config):
    """A line like `name=value` inside a section is parsed as a key by the
    game, and silently removed from the section. Catch that."""
    return ["unexpected key '%s' (a line like 'x=y' is read as an assignment - use uppercase variable names)" % k
            for k in config if not KNOWN_KEYS.match(k)]


def check_translations(name, config):
    problems = []
    for key in config:
        m = re.match(r"^(setup( [a-z-]+)?):[a-z]{2}$", key)
        if m and m.group(1) not in config:
            problems.append("[%s] has no English [%s]" % (key, m.group(1)))
    for lang in LANGUAGES:
        if "title:" + lang not in config:
            problems.append("missing title:%s" % lang)
        for section in ("description", "cli", "congrats"):
            if section in config and section + ":" + lang not in config:
                problems.append("missing [%s:%s]" % (section, lang))
        for key in config:
            if key == "win" or key.startswith("win "):
                for desc, translations, _ in win_conditions(config[key]):
                    if desc == "Complete the goal of this level":
                        continue
                    if lang not in translations:
                        problems.append("[%s] goal '%s' has no #%s: line" % (key, desc, lang))
        # Tips (separated by ---) should exist in all languages.
        if "description" in config and "description:" + lang in config:
            n_en = config["description"].count("---")
            n_l = config["description:" + lang].count("---")
            if n_en != n_l:
                problems.append("description has %d tips, [description:%s] has %d" % (n_en, lang, n_l))
    return problems


def all_levels():
    levels = []
    chapters = []
    # The bonus chapters are listed in their own file.
    for sequence in ("sequence", "bonus"):
        if os.path.exists(os.path.join(LEVELS, sequence)):
            with open(os.path.join(LEVELS, sequence)) as f:
                chapters += [c.strip() for c in f if c.strip()]
    for chapter in chapters:
        with open(os.path.join(LEVELS, chapter, "sequence")) as f:
            for level in f:
                if level.strip():
                    levels.append("%s/%s" % (chapter, level.strip()))
    return levels


def combinations(config):
    """(setup language, player language) pairs to check."""
    if not any(re.match(r"^setup( [a-z-]+)?:[a-z]{2}$", k) for k in config):
        return [("en", "en")]
    langs = ["en"] + LANGUAGES
    return [(a, b) for a in langs for b in langs]


def check_level(path, setup_lang, lang):
    errors = []
    run = LevelRun(path, setup_lang, lang)
    try:
        run.construct()
        states = run.check_win()
        if states and all(states.values()):
            errors.append("level is already solved after the setup")
        if "solution" in run.config:
            run.solve()
            states = run.check_win()
            unmet = [d for d, ok in states.items() if not ok]
            if unmet:
                errors.append("solution does not meet: %s" % "; ".join(unmet))
        elif states and "/sandbox/" not in path:
            errors.append("WARN no [solution]")
    except Exception as e:  # noqa: BLE001
        errors.append(str(e))
    finally:
        run.cleanup()
    return errors


def main():
    selected = sys.argv[1:] or all_levels()
    failures = 0
    for name in selected:
        path = os.path.join(LEVELS, name)
        config = parse(path)
        errors = check_keys(config) + check_translations(name, config)
        for setup_lang, lang in combinations(config):
            for e in check_level(path, setup_lang, lang):
                if (setup_lang, lang) != ("en", "en"):
                    e = "[setup %s, player %s] %s" % (setup_lang, lang, e)
                if e not in errors:
                    errors.append(e)
        real = [e for e in errors if not e.startswith("WARN")]
        status = "FAIL" if real else ("warn" if errors else "ok")
        print("%-4s %s" % (status, name))
        for e in errors:
            print("     - " + e.replace("\n", "\n       "))
        if real:
            failures += 1
    print("\n%d of %d levels failed" % (failures, len(selected)))
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
