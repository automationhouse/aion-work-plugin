#!/usr/bin/env python3
"""Read-only context checks of an AION WORK folder: file length for AI, Scope descriptions,
unreachable Markdown files and an on-demand index. Python 3.10+, standard library only.

Commands (run from the folder or pass --repo):
  budget [FILES...] [--files-from LIST] [--base REF] [--github]
      Markdown files over their token budget and new files without a Scope description.
  unreachable [--base REF] [--github]
      Markdown files no entry document leads to.
  index [FOLDER] [-r] [--search TEXT]
      Index of Markdown files from their Scope descriptions, with approximate tokens.

With --base the checks are a ratchet: only what the change made worse is reported (a new
file over budget, a file over budget that grew, a new file without Scope, a file that lost
its last mention). Exit code 0: nothing found, 1: findings, 2: the check could not run.
Optional settings: AION_KONTROLA.json in the folder root (references/kontrola.md).
"""

import argparse
from collections import defaultdict
import fnmatch
import json
import os
import re
import subprocess
import sys
import unicodedata
from urllib.parse import unquote

CONFIG_FILE = "AION_KONTROLA.json"
CHARS_PER_TOKEN = 3
DEFAULTS = {
    "budgets": {"AGENTS.md": 4000, "SKILL.md": 6000},
    "defaultBudget": 12000,
    "skipFolders": ["raw"],
    "archiveFolders": ["archiwum", "archive"],
    "requireScope": True,
    "entryFiles": ["AGENTS.md", "CLAUDE.md", "README.md", "AION_WZORCE.md", "open-projects.md", "DATA_SOURCES.md"],
    "entryFolders": ["people", "AION_USERS"],
    "historyFiles": ["company/decisions.md"],
    "mentionBases": [],
}
SCOPE = re.compile(r"^> \*\*Scope:\*\*\s*(.+)$", re.M)
YAML = re.compile(r"\A---\r?\n(.*?)\r?\n---", re.S)
YAML_DESCRIPTION = re.compile(r"^description:[ \t]*(.*)$", re.M)
TITLE = re.compile(r"^# (.+)$", re.M)
LINK = re.compile(r"\[[^\]]*\]\(([^)\s]+)\)")
BACKTICK = re.compile(r"`([^`\n]+)`")
MARKDOWN_PATH = re.compile(r"(?<![\w/.<-])((?:[\w.<>-]+/)*[\w.<>-]+\.md)\b")
PATTERN_ROOT = re.compile(r"^(?:<[A-Z_]+>/)+")
PLACEHOLDER = re.compile(r"<[^>/]*>|\\\*")
DESCRIPTION_LENGTH = 220

HINT_BUDGET = """
Pliki za długie dla AI: {count}.
Co to znaczy: AI wczytuje taki plik do kontekstu i zostaje mu mniej miejsca na samo zadanie.
Co zrobić: podziel plik według tematów na mniejsze i zostaw w nim spis z odsyłaczami do części,
usuń powtórzenia i starą historię (historię trzyma Git). Plik, który już był za długi,
może zostać, dopóki nie rośnie.
Możesz napisać do AI: „skróć pliki wskazane przez kontrolę repo”."""
HINT_SCOPE = """
Pliki bez opisu Scope: {count}.
Co to znaczy: z opisu powstaje spis folderu, po którym AI wybiera pliki do zadania.
Co zrobić: pod tytułem pliku dopisz `> **Scope:** jedno zdanie, co jest w pliku i dla kogo`.
Plik z nagłówkiem YAML ma opis w polu `description:`.
Możesz napisać do AI: „dopisz Scope w plikach wskazanych przez kontrolę repo”."""
HINT_UNREACHABLE = """
Martwe pliki: {count}.
Co to znaczy: żaden dokument, który czyta AI, nie wspomina tego pliku, więc AI go nie znajdzie.
Co zrobić: dopisz link albo ścieżkę w dokumencie o tym temacie (np. README.md folderu)
albo usuń plik, jeśli jest zbędny.
Możesz napisać do AI: „podepnij martwe pliki z kontroli repo”."""


class CheckError(Exception):
    pass


def git(root, *args, stdin=None):
    try:
        result = subprocess.run(["git", "-C", root, "-c", "core.quotePath=false", *args],
                                input=stdin, capture_output=True, check=False)
    except FileNotFoundError as error:
        raise CheckError("Brak Gita na tym komputerze.") from error
    if result.returncode != 0:
        message = result.stderr.decode("utf-8", errors="replace").strip()
        raise CheckError(f"git {' '.join(args[:2])}: {message}")
    return result.stdout


def load_config(root):
    config = {key: (dict(value) if isinstance(value, dict) else list(value) if isinstance(value, list) else value)
              for key, value in DEFAULTS.items()}
    path = os.path.join(root, CONFIG_FILE)
    if not os.path.isfile(path):
        return config
    try:
        with open(path, encoding="utf-8") as handle:
            custom = json.load(handle)
    except (OSError, json.JSONDecodeError) as error:
        raise CheckError(f"{CONFIG_FILE}: nie da się odczytać ({error}).") from error
    if not isinstance(custom, dict):
        raise CheckError(f"{CONFIG_FILE}: oczekiwany obiekt JSON.")
    for key, value in custom.items():
        if key not in DEFAULTS:
            raise CheckError(f"{CONFIG_FILE}: nieznane pole „{key}”.")
        expected = type(DEFAULTS[key])
        if not isinstance(value, expected) or (expected is int and isinstance(value, bool)):
            raise CheckError(f"{CONFIG_FILE}: pole „{key}” ma zły typ.")
        if key == "budgets":
            if not all(isinstance(k, str) and isinstance(v, int) and not isinstance(v, bool) and v > 0 for k, v in value.items()):
                raise CheckError(f"{CONFIG_FILE}: „budgets” to nazwy plików i dodatnie liczby tokenów.")
            config[key].update(value)
        elif isinstance(value, list):
            if not all(isinstance(item, str) and item for item in value):
                raise CheckError(f"{CONFIG_FILE}: „{key}” to lista niepustych napisów.")
            config[key] = [item.strip("/") for item in value]
        else:
            config[key] = value
    if config["defaultBudget"] <= 0:
        raise CheckError(f"{CONFIG_FILE}: „defaultBudget” musi być dodatnie.")
    return config


def tokens(text):
    return -(-len(text) // CHARS_PER_TOKEN)


def description(text):
    """One-sentence description of a file: its Scope line or YAML `description`; None when missing."""
    match = SCOPE.search(text)
    if match:
        return match.group(1).strip()
    header = YAML.match(text)
    if not header:
        return None
    field = YAML_DESCRIPTION.search(header.group(1))
    if not field:
        return None
    value = field.group(1).strip()
    if value in ("", ">", "|", ">-", "|-"):
        lines = []
        for line in header.group(1)[field.end():].splitlines()[1:]:
            if line and not line.startswith((" ", "\t")):
                break
            lines.append(line.strip())
        value = " ".join(line for line in lines if line)
    return value.strip("\"'") or None


class Folder:
    def __init__(self, root, config):
        self.root = root
        self.config = config

    def skipped(self, path):
        return any(part in self.config["skipFolders"] for part in path.split("/")[:-1])

    def archived(self, path):
        return any(part in self.config["archiveFolders"] for part in path.split("/")[:-1])

    def budget(self, path):
        return self.config["budgets"].get(os.path.basename(path), self.config["defaultBudget"])

    def entry(self, path):
        name = os.path.basename(path)
        parent = os.path.dirname(path)
        return (path in self.config["entryFiles"]
                or parent in self.config["entryFolders"]
                or path.startswith(".claude/commands/")
                or (name == "SKILL.md" and ("/.agents/skills/" in f"/{path}" or "/.claude/skills/" in f"/{path}")))

    def working_tree(self):
        """Files and Markdown contents of the working tree, including files not committed yet."""
        listed = git(self.root, "ls-files", "-z", "--cached", "--others", "--exclude-standard")
        files = sorted({path for path in listed.decode("utf-8").split("\0")
                        if path and os.path.isfile(os.path.join(self.root, path))})
        contents = {}
        for path in files:
            if path.endswith(".md"):
                with open(os.path.join(self.root, path), encoding="utf-8", errors="replace") as handle:
                    contents[path] = handle.read()
        return files, contents

    def commit(self, ref):
        """Files and Markdown contents of a commit, read from Git history."""
        listed = git(self.root, "ls-tree", "-r", "-z", "--name-only", ref)
        files = [path for path in listed.decode("utf-8").split("\0") if path]
        markdown = [path for path in files if path.endswith(".md")]
        contents = {}
        if markdown:
            data = git(self.root, "cat-file", "--batch", stdin="".join(f"{ref}:{path}\n" for path in markdown).encode())
            position = 0
            for path in markdown:
                end = data.index(b"\n", position)
                size = int(data[position:end].split()[2])
                contents[path] = data[end + 1:end + 1 + size].decode("utf-8", errors="replace")
                position = end + 1 + size + 1
        return files, contents

    def merge_base(self, ref):
        return git(self.root, "merge-base", ref, "HEAD").decode().strip()

    def renames(self, base):
        """Map of new path -> old path for files renamed or copied since base."""
        fields = git(self.root, "diff", "-z", "--name-status", "-M", base).decode("utf-8").split("\0")
        renamed, index = {}, 0
        while index < len(fields) and fields[index]:
            if fields[index].startswith(("R", "C")):
                renamed[fields[index + 2]] = fields[index + 1]
                index += 3
            else:
                index += 2
        return renamed

    def at_base(self, base, path):
        result = subprocess.run(["git", "-C", self.root, "show", f"{base}:{path}"], capture_output=True, check=False)
        return result.stdout.decode("utf-8", errors="replace") if result.returncode == 0 else None


def mentions(text):
    refs = [unquote(match.group(1).split("#")[0]) for match in LINK.finditer(text)]
    without_links = LINK.sub(" ", text)
    for match in BACKTICK.finditer(without_links):
        refs += [token.strip("\"'(),;:") for token in match.group(1).split()]
    refs += [match.group(1) for match in MARKDOWN_PATH.finditer(BACKTICK.sub(" ", without_links))]
    return [ref for ref in refs if ref and "://" not in ref and not ref.startswith("mailto:")]


class MentionGraph:
    def __init__(self, folder, files, contents):
        self.folder = folder
        self.markdown = sorted(contents)
        self.contents = contents
        self.folders = set()
        for path in files:
            parent = os.path.dirname(path)
            while parent:
                self.folders.add(parent)
                parent = os.path.dirname(parent)
        self.in_folder = defaultdict(list)
        self.by_name = defaultdict(list)
        for path in self.markdown:
            self.in_folder[os.path.dirname(path)].append(path)
            self.by_name[os.path.basename(path)].append(path)

    def folder_index(self, folder):
        readme = os.path.join(folder, "README.md") if folder else "README.md"
        return [readme] if readme in self.contents else self.in_folder[folder]

    def bases(self, source):
        bases = ["", os.path.dirname(source)]
        for pattern in self.folder.config["mentionBases"]:
            parts = pattern.split("/")
            prefix = "/".join(source.split("/")[:len(parts)])
            if len(source.split("/")) > len(parts) and fnmatch.fnmatchcase(prefix, pattern):
                bases.append(prefix)
        return bases

    def targets(self, source, ref):
        ref = PATTERN_ROOT.sub("", ref.rstrip("/"))
        pattern = "<" in ref or "*" in ref
        if pattern and not any(part and "<" not in part and "*" not in part and part not in (".", "..")
                               for part in ref.split("/")[:-1]):
            return set()
        found = set()
        for base in self.bases(source):
            path = os.path.normpath(os.path.join(base, ref)) if ref else base
            if path.startswith(".."):
                continue
            path = "" if path == "." else path
            if pattern:
                expression = re.compile("^" + PLACEHOLDER.sub("[^/]+", re.escape(path).replace("\\<", "<").replace("\\>", ">")) + "$")
                found.update(item for item in self.markdown if expression.match(item))
                for folder in self.folders:
                    if expression.match(folder):
                        found.update(self.folder_index(folder))
            elif path in self.contents:
                found.add(path)
            elif path in self.folders:
                found.update(self.folder_index(path))
        if not found and "/" not in ref:
            found.update(self.by_name.get(os.path.basename(ref), []))
        return found

    def unreachable(self):
        candidates = [path for path in self.markdown if not self.folder.skipped(path)]
        reached = {path for path in candidates if self.folder.entry(path)}
        queue = list(reached)
        history = set(self.folder.config["historyFiles"])
        while queue:
            source = queue.pop()
            if source in history:
                continue
            for ref in mentions(self.contents[source]):
                for target in self.targets(source, ref):
                    if target not in reached and not self.folder.skipped(target):
                        reached.add(target)
                        queue.append(target)
        return [path for path in candidates if path not in reached]


def annotate(enabled, path, title, message, line=None):
    if enabled:
        location = f"file={path}" + (f",line={line}" if line else "")
        print(f"::error {location},title={title}::{message}")


def run_budget(folder, args):
    root = folder.root
    if args.files or args.files_from:
        chosen = list(args.files)
        if args.files_from:
            with open(args.files_from, encoding="utf-8") as handle:
                chosen += [item for item in handle.read().replace("\0", "\n").splitlines() if item]
        chosen = [os.path.relpath(os.path.abspath(os.path.join(root, item)) if not os.path.isabs(item) else item, root)
                  for item in chosen]
    else:
        chosen = folder.working_tree()[0]
    chosen = sorted({path.replace(os.sep, "/") for path in chosen
                     if path.endswith(".md") and os.path.isfile(os.path.join(root, path)) and not folder.skipped(path)})
    base = folder.merge_base(args.base) if args.base else None
    old_paths = folder.renames(base) if base else {}
    too_long = missing = 0
    for path in chosen:
        with open(os.path.join(root, path), encoding="utf-8", errors="replace") as handle:
            text = handle.read()
        old = folder.at_base(base, old_paths.get(path, path)) if base else None
        if folder.config["requireScope"] and description(text) is None and not (base and old is not None):
            print(f"{path}: brak opisu Scope.")
            annotate(args.github, path, "Plik bez opisu Scope", "Pod tytułem dopisz `> **Scope:** jedno zdanie, co jest w pliku`.", 1)
            missing += 1
        now = tokens(text)
        limit = folder.budget(path)
        if now <= limit or folder.archived(path):
            continue
        note = ""
        if base:
            if old is not None and tokens(old) >= now:
                continue
            note = " (nowy plik)" if old is None else f", a ta zmiana go wydłuża (było ok. {tokens(old)})"
        print(f"{path}: ok. {now} tokenów, budżet tego pliku to {limit}{note}.")
        annotate(args.github, path, "Plik za długi dla AI", f"Ok. {now} tokenów przy budżecie {limit}{note}. Podziel plik albo go skróć.")
        too_long += 1
    if too_long:
        print(HINT_BUDGET.format(count=too_long))
    if missing:
        print(HINT_SCOPE.format(count=missing))
    if not too_long and not missing:
        print(f"Długość i opis Scope: w porządku ({len(chosen)} plików .md).")
    return 1 if too_long or missing else 0


def run_unreachable(folder, args):
    now = MentionGraph(folder, *folder.working_tree()).unreachable()
    reasons = {path: "żaden dokument nie prowadzi do tego pliku" for path in now}
    if args.base:
        base = folder.merge_base(args.base)
        base_files, base_contents = folder.commit(base)
        dead_before = set(MentionGraph(folder, base_files, base_contents).unreachable())
        old_paths = folder.renames(base)
        reasons = {}
        for path in now:
            old = old_paths.get(path, path)
            if old in dead_before:
                continue
            reasons[path] = ("ta zmiana usunęła ostatnią wzmiankę, która do niego prowadziła" if old in base_contents
                             else "nowy plik, do którego nie prowadzi żaden dokument")
    for path, reason in reasons.items():
        print(f"{path}: {reason}.")
        annotate(args.github, path, "Martwy plik", f"{reason[0].upper() + reason[1:]}. Dopisz link w dokumencie o tym temacie albo usuń plik.")
    if reasons:
        print(HINT_UNREACHABLE.format(count=len(reasons)))
    else:
        print("Martwe pliki: brak nowych." if args.base else "Martwe pliki: brak.")
    return 1 if reasons else 0


def plain(text):
    text = text.lower().replace("ł", "l")
    return "".join(char for char in unicodedata.normalize("NFKD", text) if not unicodedata.combining(char))


def file_count(count):
    if count == 1:
        return "1 plik .md"
    if count % 10 in (2, 3, 4) and count % 100 not in (12, 13, 14):
        return f"{count} pliki .md"
    return f"{count} plików .md"


def run_index(folder, args):
    root = folder.root
    files = [path for path in folder.working_tree()[1] if not folder.skipped(path)]
    cache = {}

    def entry(path):
        if path not in cache:
            with open(os.path.join(root, path), encoding="utf-8", errors="replace") as handle:
                text = handle.read()
            title = TITLE.search(text)
            summary = description(text) or (title.group(1).strip() if title else "")
            if len(summary) > DESCRIPTION_LENGTH:
                summary = summary[:DESCRIPTION_LENGTH].rstrip() + "…"
            cache[path] = {"tokens": tokens(text), "summary": summary, "title": title.group(1) if title else ""}
        return cache[path]

    def line(path):
        data = entry(path)
        return f"- `{path}` (ok. {data['tokens']} tok.) — {data['summary']}"

    if args.search:
        words = plain(args.search).split()
        hits = [path for path in files
                if all(word in plain(" ".join((path, entry(path)["title"], entry(path)["summary"]))) for word in words)]
        for path in hits:
            print(line(path))
        if not hits:
            print(f"Nic nie pasuje do „{args.search}”. Spróbuj krótszego hasła albo przejrzyj folder.")
        return 0 if hits else 1
    target = os.path.relpath(args.folder, root) if os.path.isabs(args.folder) else args.folder
    target = "" if target.strip("/") in ("", ".") else target.strip("/")
    prefix = f"{target}/" if target else ""
    inside = [path for path in files if path.startswith(prefix)]
    if not inside:
        print(f"Brak plików .md w „{target}”.")
        return 1
    print(f"# {target or 'główny folder'}/".replace("//", "/"))
    if args.recursive:
        for path in inside:
            print(line(path))
        return 0
    subfolders = {}
    for path in inside:
        rest = path[len(prefix):]
        if "/" in rest:
            subfolders.setdefault(rest.split("/")[0], []).append(path)
        else:
            print(line(path))
    if subfolders:
        print("\nPodfoldery:")
    for name, contents in sorted(subfolders.items()):
        path = prefix + name
        total = sum(entry(item)["tokens"] for item in contents)
        main = next((f"{path}/{item}" for item in ("README.md", "AGENTS.md") if f"{path}/{item}" in contents), None)
        summary = entry(main)["summary"] if main else ""
        print(f"- `{path}/` ({file_count(len(contents))}, ok. {total} tok.)" + (f" — {summary}" if summary else ""))
    return 0


def repository_root(path):
    try:
        return git(os.path.abspath(path), "rev-parse", "--show-toplevel").decode().strip()
    except CheckError as error:
        raise CheckError(f"{path}: to nie jest repozytorium Git ({error}).") from error


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--repo", default=".", help="folder repozytorium (domyślnie bieżący)")
    commands = parser.add_subparsers(dest="command", required=True)
    budget = commands.add_parser("budget", help="długość plików dla AI i opis Scope")
    budget.add_argument("files", nargs="*")
    budget.add_argument("--files-from", help="lista plików, po jednym w wierszu albo rozdzielona znakiem NUL")
    budget.add_argument("--base", help="zapadka względem tego commita")
    budget.add_argument("--github", action="store_true", help="adnotacje GitHub Actions")
    unreachable = commands.add_parser("unreachable", help="martwe pliki .md")
    unreachable.add_argument("--base", help="zapadka względem tego commita")
    unreachable.add_argument("--github", action="store_true", help="adnotacje GitHub Actions")
    index = commands.add_parser("index", help="spis plików .md z opisów Scope")
    index.add_argument("folder", nargs="?", default="")
    index.add_argument("-r", dest="recursive", action="store_true", help="wszystkie pliki w folderze i niżej")
    index.add_argument("--search", help="pliki, których ścieżka, tytuł albo opis zawiera wszystkie słowa")
    args = parser.parse_args(argv)
    try:
        root = repository_root(args.repo)
        folder = Folder(root, load_config(root))
        handler = {"budget": run_budget, "unreachable": run_unreachable, "index": run_index}[args.command]
        return handler(folder, args)
    except CheckError as error:
        print(f"Kontrola nie zadziałała: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
