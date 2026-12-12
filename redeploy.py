#!/usr/bin/env python3
"""Recreate the `kiri` container on a new image, reusing env/volume/network.

Windows-specific: `docker --env-file` and `-v` need native paths, not MSYS
`/tmp/...`, so the env file is written to a Windows temp path and passed through
`cygpath -w`. Env values are never printed.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

OLD = "kiri"
NEW_IMAGE = "kiri-app:latest"


def sh(*args, check=True):
    r = subprocess.run(args, capture_output=True, text=True)
    if check and r.returncode != 0:
        sys.stderr.write(r.stderr)
        raise SystemExit(f"command failed: {' '.join(args[:3])}")
    return r.stdout.strip()


# 1. Snapshot the live container so we can rebuild it exactly.
spec = json.loads(sh("docker", "inspect", OLD))[0]
cfg = spec["Config"]
env_lines = [e for e in (cfg.get("Env") or []) if "=" in e]
volumes = [
    f"{m['Name']}:{m['Destination']}"
    for m in spec.get("Mounts", [])
    if m.get("Type") == "volume" and m.get("Name")
]
networks = list(spec["NetworkSettings"]["Networks"].keys())
print(f"env vars: {len(env_lines)}  volumes: {len(volumes)}  networks: {networks}")

# 2. Write the env file to a Windows-native path (Docker CLI can't read MSYS /tmp).
win_tmp = tempfile.mkdtemp(prefix="kiri-env-")
env_path = os.path.join(win_tmp, "kiri.env")
with open(env_path, "w", encoding="utf-8", newline="\n") as fh:
    fh.write("\n".join(env_lines) + "\n")
print(f"env file written: {env_path}")

# 3. Recreate.
print("stopping + removing old container ...")
sh("docker", "stop", OLD)
sh("docker", "rm", OLD)

args = ["docker", "run", "-d", "--name", OLD, "--restart", "unless-stopped",
        "--env-file", env_path]
for v in volumes:
    args += ["-v", v]
if networks:
    args += ["--network", networks[0]]
args += ["-p", "4000:4000", NEW_IMAGE]

cid = sh(*args)
print(f"started {cid[:12]} on {NEW_IMAGE}")
shutil.rmtree(win_tmp, ignore_errors=True)

# 4. Wait for health.
import time
for i in range(1, 41):
    st = sh("docker", "inspect", OLD,
            "--format", "{{.State.Status}}|{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}")
    status, health = st.split("|")
    print(f"  [{i}] {status} / {health}")
    if status == "running" and health in ("healthy", "none"):
        break
    if status in ("exited", "dead"):
        sys.stderr.write(sh("docker", "logs", OLD, "--tail", "40"))
        raise SystemExit("FAILED: container exited")
    time.sleep(3)

print(sh("docker", "ps", "--filter", f"name=^{OLD}$",
         "--format", "{{.Names}} {{.Status}} {{.Image}}"))
