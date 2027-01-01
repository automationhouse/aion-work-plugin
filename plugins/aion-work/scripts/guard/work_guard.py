#!/usr/bin/env python3
"""AION WORK content guard. Reads Git objects; never creates commits or publishes work."""

import argparse
from contextlib import suppress
import hashlib
import json
import os
from pathlib import Path
import re
import shlex
import stat
import subprocess
import sys
import tempfile
import threading
import time

VERSION = "0.4.0"
MAX_OUTPUT = 16 * 1024 * 1024
MAX_BLOB = 50 * 1024 * 1024
MAX_COMMITS = 10000
MAX_ENTRIES = 100000
MAX_SKIPPED = 50
LFS_POINTER = b"version https://git-lfs.github.com/spec/v1\n"
HOOKS = {"pre-commit": "staged", "pre-push": "pre-push"}
API_TOKENS = (
    r"sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{24,}",
    r"[rs]k_(?:live|test)_[A-Za-z0-9]{16,}",
    r"sk_[A-Za-z0-9]{24,}",
    r"whsec_[A-Za-z0-9]{24,}",
    r"xox[baprs]-[A-Za-z0-9-]{20,}",
    r"AIza[0-9A-Za-z_-]{35}",
    r"GOCSPX-[A-Za-z0-9_-]{20,}",
    r"pat[A-Za-z0-9]{14}\.[a-f0-9]{64}",
    r"pk_\d+_[A-Z0-9]{32}",
    r"phx_[A-Za-z0-9]{40,}",
    r"sntry[su]_[A-Za-z0-9_=-]{40,}",
    r"SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}",
    r"hf_[A-Za-z0-9]{30,}",
    r"r8_[A-Za-z0-9]{30,}",
    r"gsk_[A-Za-z0-9]{40,}",
    r"xai-[A-Za-z0-9]{40,}",
    r"pplx-[A-Za-z0-9]{40,}",
    r"ntn_[A-Za-z0-9]{40,}",
    r"lin_api_[A-Za-z0-9]{30,}",
    r"figd_[A-Za-z0-9_-]{30,}",
    r"npm_[A-Za-z0-9]{36}",
    r"sbp_[a-f0-9]{40}",
    r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}:[0-9a-f]{32}",
    r"\d{8,10}:AA[A-Za-z0-9_-]{33}",
)
OID = re.compile(r"(?:[0-9a-f]{40}|[0-9a-f]{64})\Z")
RULES = {
    "private_key": re.compile(r"-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----"),
    "github_token": re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})"),
    "aws_key": re.compile(r"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b"),
    "api_token": re.compile(r"\b(?:" + "|".join(API_TOKENS) + ")"),
    "credential_url": re.compile(r"\b(?:https?|postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis)://[^\s/:@]+:[^\s/@]{4,}@", re.I),
}


class Blocked(Exception):
    def __init__(self, code, path=None):
        self.code = code
        self.path = path


def require(condition, code, path=None):
    if not condition:
        raise Blocked(code, path)


def valid_oid(value):
    require(bool(OID.fullmatch(value)), "invalid_object_id")
    return value


def is_zero(value):
    return bool(value) and set(value) == {"0"}


class CleanBlobs:
    """Only successful blob checks can be reused. Paths and history are always checked."""

    def __init__(self, guard):
        self.previous = set()
        self.clean = set()
        self.file = None
        self.hits = 0
        try:
            self.open(guard)
        except Blocked as error:
            if error.code != "linked_hook_path":
                raise
            self.file = None
        except (OSError, ValueError, RuntimeError):
            self.file = None

    def open(self, guard):
        folder = Path.home().resolve(strict=True) / ".aion-work-guard"
        if folder.resolve().is_relative_to(guard.root.resolve()):
            return
        folder.mkdir(mode=0o700, exist_ok=True)
        no_links(folder)
        info = folder.stat()
        if os.name == "posix" and (info.st_uid != os.getuid() or info.st_mode & 0o077):
            return

        objects = guard.git("rev-parse", "--git-path", "objects").rstrip(b"\n")
        store = (guard.root / os.fsdecode(objects)).resolve(strict=True)
        scope = hashlib.sha256(os.fsencode(store)).hexdigest()
        rules = Path(__file__).read_bytes() + json.dumps(guard.policy, sort_keys=True).encode()
        self.rules = hashlib.sha256(rules + scope.encode()).digest()
        self.file = folder / scope
        no_links(self.file)
        if not self.file.exists():
            return
        info = self.file.lstat()
        if not stat.S_ISREG(info.st_mode) or info.st_size > 65 * (MAX_ENTRIES + 1):
            return
        if os.name == "posix" and (info.st_uid != os.getuid() or info.st_mode & 0o077):
            return
        checksum, _, body = self.file.read_bytes().partition(b"\n")
        if checksum == hashlib.sha256(self.rules + body).hexdigest().encode():
            self.previous = set(body.splitlines())

    def check(self, guard, oid, data, path):
        # Even a damaged Git object can have a valid header. Verify all bytes before reuse.
        digest = hashlib.new("sha1" if len(oid) == 40 else "sha256")
        digest.update(f"blob {len(data)}\0".encode())
        digest.update(data)
        require(digest.hexdigest() == oid, "git_read_failed")
        key = hashlib.sha256(data).hexdigest().encode() if self.file else None
        if key in self.previous:
            self.hits += 1
        else:
            guard.content(data, path)
            guard.checked += 1
        if key:
            self.clean.add(key)

    def persist(self):
        with suppress(OSError):
            self.save()

    def save(self):
        if not self.file or self.clean <= self.previous:
            return
        records = self.clean | self.previous
        if len(records) > MAX_ENTRIES:
            records = self.clean
        body = b"\n".join(sorted(records))
        checksum = hashlib.sha256(self.rules + body).hexdigest().encode()
        with tempfile.TemporaryDirectory(dir=self.file.parent) as directory:
            temporary = Path(directory) / "checked"
            with temporary.open("xb") as stream:
                temporary.chmod(0o600)
                stream.write(checksum + b"\n" + body)
            os.replace(temporary, self.file)


class Guard:
    def __init__(self, root):
        self.root = root
        self.deadline = time.monotonic() + 120
        self.seen = set()
        self.cache = None
        self.checked = 0
        self.entries = 0
        self.files = set()
        self.lfs = set()
        self.skipped = {}
        self.batch = None
        self.commits = set()
        self.policy = json.loads(Path(__file__).with_name("policy.json").read_text())
        require(self.policy["version"] == 1, "unsupported_policy")

    def command(self, *args):
        return ["git", "--no-pager", "--no-optional-locks", "-c", "core.fsmonitor=false", "-c", "protocol.allow=never", "-C", str(self.root), *args]

    def environment(self):
        return dict(os.environ, GIT_NO_REPLACE_OBJECTS="1", GIT_NO_LAZY_FETCH="1", GIT_TERMINAL_PROMPT="0")

    def git(self, *args, missing_ok=False, max_output=MAX_OUTPUT):
        require(time.monotonic() < self.deadline, "scan_timeout")
        with tempfile.TemporaryFile() as output:
            result = subprocess.run(self.command(*args), stdout=output, stderr=subprocess.DEVNULL, env=self.environment(), timeout=min(30, max(1, self.deadline - time.monotonic())))
            output.seek(0)
            data = output.read(max_output + 1)
        require(len(data) <= max_output, "output_limit")
        if result.returncode and missing_ok:
            return None
        require(result.returncode == 0, "git_read_failed")
        return data

    def path(self, path, mode):
        parts = path.replace("\\", "/").casefold().split("/")
        require(not any(part in {item.casefold() for item in self.policy["blockedComponents"]} for part in parts), "blocked_folder", path)
        normalized = "/".join(parts)
        require(not any(normalized == item or normalized.endswith("/" + item) for item in self.policy["credentialPaths"]), "credential_file", path)
        is_template = mode in ("100644", "100755") and path.rsplit("/", 1)[-1] == ".env.example"
        prefix_parts = parts[:-1] if is_template else parts
        require(not any(part.startswith(tuple(self.policy["blockedPrefixes"])) for part in prefix_parts), "environment_file", path)
        require(parts[-1] not in self.policy["privateKeyNames"], "private_key_file", path)
        require(not parts[-1].endswith(tuple(self.policy["privateKeySuffixes"])), "private_key_file", path)

    def content(self, data, path):
        # Preserve ASCII secret signatures in every format without rejecting binary assets.
        # This does not decode images, compressed archives or external LFS objects.
        text = data.decode("ascii", errors="replace")
        # These literals occur in every match of their rule, including URLs with mixed case.
        if "-----BEGIN " in text:
            require(not RULES["private_key"].search(text), "private_key", path)
        if "gh" in text:
            require(not RULES["github_token"].search(text), "github_token", path)
        if "AKIA" in text or "ASIA" in text:
            require(not RULES["aws_key"].search(text), "aws_key", path)
        require(not RULES["api_token"].search(text), "api_token", path)
        if "://" in text:
            require(not RULES["credential_url"].search(text), "credential_url", path)

    def object(self, oid, kind, path):
        valid_oid(oid)
        identity = (oid, kind)
        if identity in self.seen:
            return
        data = self.read(oid, kind, path)
        if kind == "blob":
            self.cache.check(self, oid, data, path)
        else:
            self.content(data, path)
        if data.startswith(LFS_POINTER):
            self.lfs.add(oid)
        self.seen.add(identity)

    def read(self, oid, kind, path):
        # One long-lived reader: a process per object made a long history slower than the time budget.
        require(time.monotonic() < self.deadline, "scan_timeout")
        if self.batch is None:
            self.batch = subprocess.Popen(self.command("cat-file", "--batch"), stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, env=self.environment())
            # Pipe reads have no timeout, so the reader is stopped when the scan budget ends.
            stop = threading.Timer(max(0, self.deadline - time.monotonic()), self.batch.kill)
            stop.daemon = True
            stop.start()
        self.batch.stdin.write(oid.encode("ascii") + b"\n")
        self.batch.stdin.flush()
        header = self.batch.stdout.readline().decode("ascii", errors="replace").split()
        require(time.monotonic() < self.deadline, "scan_timeout")
        require(len(header) == 3 and header[:2] == [oid, kind], "git_read_failed")
        size = int(header[2])
        require(0 <= size <= MAX_BLOB, "file_size_limit", path)
        data = self.batch.stdout.read(size + 1)
        require(time.monotonic() < self.deadline, "scan_timeout")
        require(len(data) == size + 1 and data.endswith(b"\n"), "git_read_failed")
        return data[:-1]

    def entry(self, mode, oid, path):
        self.entries += 1
        require(self.entries <= MAX_ENTRIES, "entry_limit")
        self.path(path, mode)
        # Gitlinks contain only an object ID; do not read a submodule's working copy.
        if mode == "160000":
            self.skipped[path] = "submodule"
            return
        require(mode in ("100644", "100755", "120000"), "unsupported_file_mode", path)
        self.files.add(path)
        self.object(oid, "blob", path)
        if mode == "120000":
            self.skipped[path] = "symlink_target"
        if oid in self.lfs:
            self.skipped[path] = "lfs_object"

    def staged(self):
        # Read the actual index (including GIT_INDEX_FILE), never the working file.
        records = self.git("ls-files", "--stage", "-z").split(b"\0")
        for record in filter(None, records):
            self.index_entry(record)
        require(self.files, "nothing_scanned")

    def report(self):
        require(time.monotonic() < self.deadline, "scan_timeout")
        skipped = [{"path": path, "reason": reason} for path, reason in self.skipped.items()]
        return {"files": len(self.files), "checkedBlobs": self.checked, "reusedBlobs": self.cache.hits, "skipped": skipped[:MAX_SKIPPED], "skippedCount": len(skipped)}

    def index_entry(self, record):
        metadata, raw_path = record.split(b"\t", 1)
        mode, oid, stage = metadata.decode("ascii").split()
        require(stage == "0", "unmerged_index")
        self.entry(mode, oid, raw_path.decode("utf-8"))

    def tree(self, commit):
        for record in filter(None, self.git("ls-tree", "-r", "-z", commit).split(b"\0")):
            self.tree_entry(record)

    def tree_entry(self, record):
        metadata, raw_path = record.split(b"\t", 1)
        mode, kind, oid = metadata.decode("ascii").split()
        require(kind == "blob" or (kind == "commit" and mode == "160000"), "unsupported_file_mode", raw_path.decode("utf-8"))
        self.entry(mode, oid, raw_path.decode("utf-8"))

    def commit_target(self, oid):
        # Inspect annotated tag messages as well as the eventual commit.
        for _ in range(10):
            kind = self.git("cat-file", "-t", oid).decode().strip()
            if kind == "commit":
                return oid
            require(kind == "tag", "unsupported_push_target")
            self.object(oid, "tag", "<tag metadata>")
            first_line = self.git("cat-file", "tag", oid).splitlines()[0].decode()
            require(first_line.startswith("object "), "invalid_tag")
            oid = valid_oid(first_line.removeprefix("object "))
        raise Blocked("tag_depth_limit")

    def update(self, line):
        fields = line.split()
        require(len(fields) == 4, "invalid_push_input")
        _, local, _, remote = fields
        valid_oid(local)
        valid_oid(remote)
        if is_zero(local):
            return
        target = self.commit_target(local)
        arguments = [target]
        remote_commit = self.remote_commit(remote)
        if remote_commit:
            arguments.append("^" + remote_commit)
        revisions = self.git("rev-list", "--max-count=" + str(MAX_COMMITS + 1), *arguments, "--").decode().splitlines()
        require(len(revisions) <= MAX_COMMITS, "history_limit")
        for commit in dict.fromkeys([target, *revisions]):
            self.commit(commit, whole_tree=commit == target)

    def remote_commit(self, oid):
        if is_zero(oid):
            return None
        value = self.git("rev-parse", "--verify", oid + "^{commit}", missing_ok=True)
        return valid_oid(value.decode().strip()) if value else None

    def commit(self, oid, whole_tree):
        self.object(oid, "commit", "<commit metadata>")
        if whole_tree:
            self.tree(oid)
            return
        if oid in self.commits:
            return
        self.commits.add(oid)
        # Every parent is either pushed in this update or already on the remote, so the files
        # a commit adds or changes against each parent cover all the content it brings.
        records = self.git("diff-tree", "-r", "-z", "-m", "--root", "--no-commit-id", "--no-renames", "--diff-filter=d", oid).split(b"\0")
        for metadata, raw_path in zip(records[0::2], records[1::2]):
            _, mode, _, new, _ = metadata.decode("ascii").split()
            self.entry(mode, new, raw_path.decode("utf-8"))

    def pre_push(self):
        require(not os.environ.get("GIT_GRAFT_FILE"), "grafted_history")
        require(self.git("rev-parse", "--is-shallow-repository").strip() == b"false", "shallow_history")
        grafts = Path(os.fsdecode(self.git("rev-parse", "--git-path", "info/grafts").strip()))
        require(not (self.root / grafts).exists(), "grafted_history")
        raw = sys.stdin.buffer.read(128 * 1024 + 1)
        require(len(raw) <= 128 * 1024, "push_input_limit")
        for line in raw.decode("utf-8").splitlines():
            self.update(line)


def no_links(path):
    for item in [path, *path.parents]:
        require(not item.is_symlink(), "linked_hook_path")
        attributes = getattr(item.lstat(), "st_file_attributes", 0) if item.exists() else 0
        require(not attributes & getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0), "linked_hook_path")


def hook_files(guard):
    require(not guard.git("config", "--get", "core.hooksPath", missing_ok=True), "custom_hooks_require_integration")
    raw = os.fsdecode(guard.git("rev-parse", "--git-path", "hooks").strip())
    hooks = guard.root / raw
    no_links(hooks)
    return hooks


def wrapper(python, script, operation):
    return f'#!/bin/sh\n# AION WORK content guard {VERSION}\nexec {shlex.quote(python)} {shlex.quote(script)} {operation}\n'.encode()


def installation(guard):
    hooks = hook_files(guard)
    destination = hooks / "work-guard"
    files = {
        destination / "work_guard.py": Path(__file__).read_bytes(),
        destination / "policy.json": Path(__file__).with_name("policy.json").read_bytes(),
    }
    for name, operation in HOOKS.items():
        files[hooks / name] = wrapper(Path(sys.executable).as_posix(), (destination / "work_guard.py").absolute().as_posix(), operation)
    return files


def status(guard):
    files = installation(guard)
    return all(matches(path, content) for path, content in files.items())


def matches(path, content):
    no_links(path)
    return path.is_file() and path.read_bytes() == content and (path.suffix != "" or os.access(path, os.X_OK))


def install(guard):
    files = installation(guard)
    for path, content in files.items():
        require(not path.exists() or matches(path, content), "existing_hooks_require_integration")
    for path, content in files.items():
        write_new(path, content)
    require(status(guard), "hook_installation_incomplete")


def own_wrapper(path):
    no_links(path)
    if not path.is_file():
        return False
    content = path.read_bytes()
    try:
        words = shlex.split(content.decode("utf-8").split("\n")[2])
    except (ValueError, IndexError):
        return False
    script = Path(words[2]) if len(words) == 4 else Path()
    if script.name != "work_guard.py" or script.parent.name != "work-guard":
        return False
    return content == wrapper(words[1], words[2], HOOKS[path.name])


def repair(guard):
    # Wrappers hold absolute paths, so a moved folder or a new interpreter breaks them.
    files = installation(guard)
    wrappers = {path: content for path, content in files.items() if path.name in HOOKS}
    for path, content in files.items():
        require(matches(path, content) or (path in wrappers and own_wrapper(path)), "existing_hooks_require_integration")
    for path, content in wrappers.items():
        temporary = path.with_name(path.name + ".aion-tmp")
        no_links(temporary)
        temporary.write_bytes(content)
        temporary.chmod(0o755)
        os.replace(temporary, path)
    require(status(guard), "hook_installation_incomplete")


def write_new(path, content):
    no_links(path)
    if path.exists():
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("xb") as handle:
        handle.write(content)
    if path.suffix == "":
        path.chmod(0o755)


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise Blocked("invalid_arguments")


def main():
    parser = Parser(description=__doc__)
    parser.add_argument("command", choices=["staged", "pre-push", "install", "status", "repair"])
    parser.add_argument("--repo", type=Path, default=Path.cwd())
    args = parser.parse_args()
    guard = Guard(args.repo.absolute())
    require(guard.git("rev-parse", "--is-inside-work-tree").strip() == b"true", "working_copy_required")
    guard.root = Path(os.fsdecode(guard.git("rev-parse", "--show-toplevel").strip()))
    if args.command == "install":
        install(guard)
    elif args.command == "repair":
        repair(guard)
    elif args.command == "status":
        require(status(guard), "guard_not_installed")
    else:
        guard.cache = CleanBlobs(guard)
        scan = guard.staged if args.command == "staged" else guard.pre_push
        try:
            scan()
        except Blocked as error:
            if error.code == "scan_timeout":
                guard.cache.persist()
            raise
        guard.cache.persist()
    scanned = guard.report() if args.command in ("staged", "pre-push") else {}
    print(json.dumps({"ok": True, "operation": args.command, "policyVersion": guard.policy["version"], **scanned}))


if __name__ == "__main__":
    try:
        main()
    except Blocked as error:
        print(json.dumps({"ok": False, "code": error.code, "path": error.path}), file=sys.stderr)
        sys.exit(1)
    except (OSError, ValueError, KeyError, subprocess.SubprocessError):
        # Never echo Git stderr, matched text, credentials or subprocess arguments.
        print(json.dumps({"ok": False, "code": "scan_unavailable"}), file=sys.stderr)
        sys.exit(1)
