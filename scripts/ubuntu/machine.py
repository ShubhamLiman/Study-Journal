#!/usr/bin/env python3
"""Runs the commands of lessons about a real Linux in throwaway machines, and prints what they answer as JSON.

machine.py JOBS.json, or - to read them from the input: a list of jobs, a few at a time. Each job gets one or two fresh machines (containers with their
own users, services and network) made from /srv/journal/base, which setup.sh prepares. They see none of the author's
files and are deleted afterwards. A job is
  { machines: ["ubuntu"], online?, prepare, prepareServer?, commands: [{ run, answer?, stop?, wait?, write? }],
    scenes: [{ kind, ... }], watch: [paths] }
The commands are typed into a login shell of the user asha, one after another. After each of them the state is read.
"""
import base64
import concurrent.futures, contextlib, fcntl, json, os, pty, re, select, shlex, shutil, signal, struct, subprocess, sys, termios, time

BASE = "/srv/journal/base"
ROOT = "/srv/journal/runs"
PROMPT = re.compile(rb"\x1e(\d+)\x1f([^\x1f]*)\x1f([^\x1f]*)\x1f([^\x1e]*)\x1e")


@contextlib.contextmanager
def internet():
    """The machines that reach the internet share one address, so there is one such job at a time."""
    with open("/run/journal-online", "w") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        yield


def sh(*cmd, check=True, **kw):
    r = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if check and r.returncode:
        raise RuntimeError(f"{' '.join(cmd)[:200]}: {(r.stderr or r.stdout).strip()[-600:]}")
    return r.stdout


class Machine:
    def __init__(self, id, name, address, bridge, hosts):
        self.id, self.name, self.dir, self.root = f"{id}-{name}", name, f"{ROOT}/{id}-{name}", f"{ROOT}/{id}-{name}/root"
        for d in ("root", "upper", "work"):
            os.makedirs(f"{self.dir}/{d}")
        sh("mount", "-t", "overlay", "overlay", "-o", f"lowerdir={BASE},upperdir={self.dir}/upper,workdir={self.dir}/work", self.root)
        self.put("/etc/hostname", name + "\n")
        self.put("/etc/hosts", "127.0.0.1 localhost\n" + "".join(f"{a} {n}\n" for n, a in hosts.items()))
        shutil.copy("/etc/resolv.conf", f"{self.root}/etc/resolv.conf")
        self.proc = subprocess.Popen(["systemd-nspawn", "-q", "-b", "-D", self.root, "-M", self.id, f"--hostname={name}", f"--network-bridge={bridge}",
                                      "--link-journal=no", "--resolv-conf=off", "--console=pipe"], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.address = address

    def ready(self):
        until = time.monotonic() + 60
        while time.monotonic() < until:
            self.leader = sh("machinectl", "show", self.id, "-p", "Leader", "--value", check=False).strip()
            if self.leader and self.do("systemctl is-system-running", check=False).strip() in ("running", "degraded"):
                break
            time.sleep(0.1)
        else:
            raise RuntimeError(f"{self.name} did not start")
        self.do(f"ip addr add {self.address}/24 dev host0; ip link set host0 up; ip route add default via 10.20.0.1; rm -f /run/nologin")

    def put(self, path, text):
        with open(self.root + path, "w") as f:
            f.write(text)

    def do(self, script, user=None, check=True):
        """Runs a script beside the shell of the lesson, as root or as a user."""
        cmd = ["runuser", "-u", user, "--", "bash", "-c", script] if user else ["bash", "-c", script]
        return sh("nsenter", "-t", self.leader, "-m", "-u", "-i", "-n", "-p", *cmd, check=check, cwd="/", env={"PATH": "/usr/sbin:/usr/bin:/sbin:/bin", "LC_ALL": "C.UTF-8", "LANG": "C.UTF-8"})

    def stop(self):
        sh("machinectl", "terminate", self.id, check=False)
        try:
            self.proc.wait(10)
        except subprocess.TimeoutExpired:
            self.proc.kill()
            self.proc.wait()
        sh("umount", "-l", self.root, check=False)
        if not os.path.ismount(self.root):  # only the layer of this run is deleted, the base stays
            shutil.rmtree(self.dir, ignore_errors=True)


class Shell:
    """A terminal with a login shell of asha. The prompt tells when a command is done, how it ended, and where we are."""

    def __init__(self, machine):
        self.pid, self.fd = pty.fork()
        if not self.pid:
            os.environ.update(TERM="xterm", LC_ALL="C.UTF-8")
            os.execvp("machinectl", ["machinectl", "-q", "shell", f"root@{machine.id}", "/usr/bin/su", "-", "asha"])
        fcntl.ioctl(self.fd, termios.TIOCSWINSZ, struct.pack("HHHH", 30, 80, 0, 0))
        self.rest = b""
        self.until_prompt(20)

    def until_prompt(self, seconds, answers=(), stop=None):
        answers, got, start = list(answers), self.rest, time.time()
        while True:
            m = PROMPT.search(got)
            if m:
                self.rest = got[m.end():]
                return got[: m.start()], int(m[1]), m[2].decode(), m[3].decode(), m[4].decode()
            if time.time() - start > seconds:
                raise RuntimeError(f"no end after {seconds} s: {got[-300:]!r}")
            if stop and time.time() - start > stop:
                os.write(self.fd, b"\x03")
                got += b"^C\r\n"
                stop = None
            if select.select([self.fd], [], [], 0.5 if answers else 0.1)[0]:
                try:
                    got += os.read(self.fd, 65536)
                except OSError:
                    raise RuntimeError(f"the shell ended: {got[-300:]!r}")
            elif answers and clean(got) and not got.endswith(b"\n"):  # a question stands there and waits
                secret = re.search(r"password.{0,40}:$", clean(got), re.I)
                line = answers.pop(0).encode()
                got += b"" if secret else b" " + line + b"\r\n"  # what is typed can be seen, but not a password
                os.write(self.fd, line + b"\n")

    def type(self, line, seconds=30, answers=(), stop=None):
        while select.select([self.fd], [], [], 0)[0]:  # what still came after the last prompt
            os.read(self.fd, 65536)
        self.rest = b""
        os.write(self.fd, line.encode() + b"\n")
        return self.until_prompt(seconds, answers, stop)

    def close(self):
        with contextlib.suppress(OSError):
            os.kill(self.pid, signal.SIGHUP)
        os.close(self.fd)
        with contextlib.suppress(OSError):
            os.waitpid(self.pid, 0)


def clean(raw):
    text = raw.decode("utf-8", "replace")
    text = re.sub(r"\x1b7.*?\x1b8", "", text, flags=re.S)  # the progress bar of apt, which it wipes away at the end
    text = re.sub(r"\r+\n", "\n", text)
    text = re.sub(r"\x1b\][^\x07\x1b]*(\x07|\x1b\\)|\x1b[\[(][0-9;:?]*[A-Za-z]|\x1b[=>78]", "", text)
    text = "\n".join(part.rsplit("\r", 1)[-1] for part in text.split("\n"))  # a line that was written over
    return re.sub(r"[ \t]+$", "", text, flags=re.M).rstrip("\n").lstrip("\n")


# What the pictures show. Each of them reads the machine as it is after a command.
READ = r'''
import grp, json, os, pwd, subprocess, sys
scene = json.loads(sys.argv[1])
home = "/home/asha/"
full = lambda p: os.path.normpath(p if p.startswith("/") else home + p)
out = lambda *c: subprocess.run(c, capture_output=True, text=True).stdout
def name(get, id, field):
    try: return getattr(get(id), field)
    except KeyError: return str(id)
def file(p):
    try: s = os.lstat(full(p))
    except OSError: return None
    kind = "folder" if os.path.isdir(full(p)) else "file"
    return {"path": p, "kind": kind, "mode": "%03o" % (s.st_mode & 0o777), "owner": name(pwd.getpwuid, s.st_uid, "pw_name"), "group": name(grp.getgrgid, s.st_gid, "gr_name")}
def may(user, p, what):
    return subprocess.run(["runuser", "-u", user, "--", "test", "-" + what, full(p)], cwd="/", capture_output=True).returncode == 0
def users():
    r = []
    for n in scene["names"]:
        try: u = pwd.getpwnam(n)
        except KeyError: continue
        main = name(grp.getgrgid, u.pw_gid, "gr_name")
        r.append({"name": n, "groups": [main] + sorted(g.gr_name for g in grp.getgrall() if n in g.gr_mem and g.gr_name != main), "login": not u.pw_shell.endswith(("nologin", "false"))})
    return r
kind = scene["kind"]
if kind in ("rights", "people"):
    people = users()
    files = [f for f in map(file, scene["files"]) if f]
    for f in files: f["can"] = {u["name"]: "".join(w if may(u["name"], f["path"], w) else "-" for w in "rwx") for u in people}
    r = {"users": people, "files": files}
elif kind == "package":
    r = {}
    for p in scene["names"]:
        known = [l.split(":", 1)[1].strip() for l in out("apt-cache", "show", "--no-all-versions", p).splitlines() if l.startswith("Version:")]
        have = out("dpkg-query", "-W", "-f", "${db:Status-Status} ${Version}", p).split()
        r[p] = {"listed": known[0] if known else None, "installed": have[1] if have[:1] == ["installed"] else None}
elif kind == "processes":
    rows = {}
    for l in out("ps", "-ewwo", "pid=,ppid=,stat=,user:32=,args=").splitlines():
        pid, ppid, stat, user, args = l.split(None, 4)
        rows[int(pid)] = {"pid": int(pid), "ppid": int(ppid), "state": stat[0], "user": user, "run": args}
    shells = [p for p in rows.values() if p["user"] == "asha" and p["run"] == "-bash"]
    keep = {p["pid"] for p in shells}
    if shells:
        for p in sorted(rows):
            q = p
            while q in rows and q not in keep: q = rows[q]["ppid"]
            if q in keep: keep.add(p)
    for p in rows.values():
        if p["user"] == "asha" and p["pid"] not in keep and "systemd" not in p["run"] and "sd-pam" not in p["run"]: keep.add(p["pid"])
    keep = {p for p in keep if "sd-pam" not in rows[p]["run"]}
    r = [rows[p] for p in sorted(keep)]
    for p in r:
        if p["run"] == "-bash": p["run"] = "bash"
elif kind == "disk":
    p = full(scene["folder"])
    parts = []
    for n in sorted(os.listdir(p)) if os.path.isdir(p) else []:
        parts.append([n, int(out("du", "-sk", os.path.join(p, n)).split()[0])])
    held = 0
    for l in out("lsof", "-nP", "+L1", "-F", "sn").split("\n"):
        if l.startswith("s"): size = int(l[1:])
        if l.startswith("n" + p + "/"): held += size // 1024
    r = {"parts": sorted(parts, key=lambda x: -x[1]), "held": held}
elif kind == "doors":
    doors = {}
    for l in out("ss", "-Htlnp").splitlines():
        c = l.split(None, 5)
        address, port = c[3].rsplit(":", 1)
        prog = c[5].split('"')[1] if len(c) > 5 and '"' in c[5] else "?"
        d = doors.setdefault(int(port), {"port": int(port), "program": prog, "open": "here"})
        if not address.startswith(("127.", "[::1]")): d["open"] = "everyone"
    r = [doors[p] for p in sorted(doors)]
elif kind == "service":
    r = {}
    for u in scene["names"]:
        d = dict(l.split("=", 1) for l in out("systemctl", "show", u, "-p", "LoadState,ActiveState,SubState,UnitFileState,NRestarts,MainPID,Result,ExecMainStatus").splitlines())
        r[u] = None if d["LoadState"] != "loaded" else {"active": d["ActiveState"], "sub": d["SubState"], "enabled": d["UnitFileState"] == "enabled", "restarts": int(d.get("NRestarts") or 0), "pid": int(d.get("MainPID") or 0), "result": d.get("Result"), "code": int(d.get("ExecMainStatus") or 0)}
elif kind == "exists":
    r = [p for p in scene["files"] if os.path.exists(full(p))]
    k = home + ".ssh/authorized_keys"
    r = {"files": r, "keys": sum(1 for l in open(k) if l.strip()) if os.path.exists(k) else 0}
elif kind == "text":
    r = {}
    for p in scene["files"]:
        if os.path.isfile(full(p)): r[p] = open(full(p), errors="replace").read()
print(json.dumps(r))
'''


def read(machine, scene):
    r = subprocess.run(["nsenter", "-t", machine.leader, "-m", "-u", "-i", "-n", "-p", "python3", "-", json.dumps(scene)], input=READ, capture_output=True, text=True, cwd="/", env={"PATH": "/usr/sbin:/usr/bin:/sbin:/bin", "LC_ALL": "C.UTF-8"})
    if r.returncode:
        raise RuntimeError(f"the picture {scene['kind']}: {r.stderr.strip()[-400:]}")
    return json.loads(r.stdout)


def state(machines, job):
    s = {}
    scene = job.get("scene")
    if scene and scene["kind"] == "exists":  # two computers
        s["scene"] = {m.name: read(m, scene) for m in machines}
    elif scene:
        s["scene"] = read(machines[-1] if scene.get("on") == "server" else machines[0], scene)
    if job.get("watch"):
        s["files"] = read(machines[0], {"kind": "text", "files": job["watch"]})
    return s


def place(path):
    """The folder as the lessons write it: "" is the home folder, a folder in it has no slash in front."""
    if path == "~":
        return ""
    return path[2:] if path.startswith("~/") else path


def practice(shell, text, what):
    if not text:
        return
    shell.machine.put("/.prepare", f"set -e\n{text}\n")  # /tmp is a file system of its own in there
    log = shell.machine.root + "/var/tmp/log"
    # in a second shell: an error must not close the terminal
    out, code, *_ = shell.type("bash -c '. /.prepare > /var/tmp/log 2>&1; pwd > /var/tmp/at'; C=$?; [ -f /var/tmp/at ] && cd \"$(cat /var/tmp/at)\"; (exit $C)", 180)
    if code:
        raise RuntimeError(f"{what}: {open(log, errors='replace').read()[-600:]}")
    shell.type("rm -f /var/tmp/log /var/tmp/at; unset C")


def run(job, number):
    id = f"sj{os.getpid() % 100000}x{number}"
    bridge = id[:15]
    machines, shells = [], []
    online = job.get("online")
    with internet() if online else contextlib.nullcontext():
        try:
            sh("ip", "link", "add", bridge, "type", "bridge")
            sh("ip", "link", "set", bridge, "up")
            if online:
                sh("ip", "addr", "add", "10.20.0.1/24", "dev", bridge)
                sh("sysctl", "-qw", "net.ipv4.ip_forward=1")
                sh("nft", f'add table ip {id}; add chain ip {id} out {{ type nat hook postrouting priority 100; }}; add rule ip {id} out ip saddr 10.20.0.0/24 oifname != "{bridge}" masquerade')
            hosts = {n: f"10.20.0.{5 + i}" for i, n in enumerate(job["machines"])}
            for n, a in hosts.items():
                machines.append(Machine(id, n, a, bridge, hosts))
            for m in machines:
                m.ready()
            for m, text in list(zip(machines, (job.get("prepare"), job.get("prepareServer"))))[::-1]:
                s = Shell(m)
                s.machine = m
                shells.append(s)
                practice(s, text, "the practice files" + (" on the server" if m is not machines[0] else ""))
            shell = shells[-1]
            _, _, at, user, host = shell.type("true")
            result = {"begin": {"cwd": place(at), "user": user, "host": host, **state(machines, job)}, "results": []}
            for c in job["commands"]:
                line = c["run"]
                if c.get("write"):
                    target = line.split()[-1]
                    line = f"echo {base64.b64encode((c['write'] + chr(10)).encode()).decode()} | base64 -d | {'sudo ' if line.startswith('sudo') else ''}tee {target} > /dev/null"
                out, code, at, user, host = shell.type(line, answers=(c.get("answer") or "").split("\n") if c.get("answer") is not None else (), seconds=90 if online else 40, stop=c.get("stop") and (c["stop"] if c["stop"] is not True else 1.5))
                if c.get("wait"):
                    time.sleep(c["wait"])
                result["results"].append({"out": clean(out), "exit": code, "cwd": place(at), "user": user, "host": host, **state(machines, job)})
            return result
        except Exception as e:
            return {"error": str(e)}
        finally:
            for s in shells:
                s.close()
            for m in machines:
                m.stop()
            sh("ip", "link", "delete", bridge, check=False)
            if online:
                sh("nft", "delete", "table", "ip", id, check=False)


if __name__ == "__main__":
    with sys.stdin if sys.argv[1] == "-" else open(sys.argv[1]) as f:
        jobs = json.load(f)
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        json.dump(list(pool.map(run, jobs, range(len(jobs)))), sys.stdout)
