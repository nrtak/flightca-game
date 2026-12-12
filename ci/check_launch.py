"""Start the release app on an iOS 27 simulator and wait for a usable briefing."""
import json
import os
from pathlib import Path
import subprocess
import sys
import time
import uuid


def simctl(*args, env=None):
    return subprocess.check_output(
        ['xcrun', 'simctl', *args], text=True, timeout=180, env=env
    ).strip()


def check_launch(app, bundle):
    devices = json.loads(simctl('list', 'devices', 'available', '--json'))['devices']
    phones = [(runtime, device) for runtime, group in devices.items()
              if '.iOS-27-' in runtime for device in group
              if device['name'].startswith('iPhone')]
    if not phones:
        raise RuntimeError('The Xcode runner needs an iOS 27 iPhone simulator.')
    runtime, phone = phones[-1]
    device = phone['udid']
    print('Launching on', phone['name'], runtime, flush=True)
    if phone['state'] != 'Booted':
        simctl('boot', device)
    simctl('bootstatus', device, '-b')
    simctl('install', device, app)
    for attempt in ('Cold launch', 'Relaunch'):
        marker = uuid.uuid4().hex
        result = simctl('launch', '--terminate-running-process', device, bundle,
                        env={**os.environ, 'SIMCTL_CHILD_JET_FORCE_LAUNCH_CHECK': marker})
        pid = int(result.rsplit(':', 1)[-1].strip())
        flag = Path(simctl('get_app_container', device, bundle, 'data')) / 'tmp' / marker
        deadline = time.monotonic() + 60
        while not flag.exists():
            os.kill(pid, 0)
            if time.monotonic() >= deadline:
                raise RuntimeError(f'{attempt}: the game did not reach the mission briefing.')
            time.sleep(.5)
        time.sleep(3)
        os.kill(pid, 0)
        print(f'{attempt}: mission name, pilot artwork and Launch button ready.', flush=True)


if __name__ == '__main__':
    check_launch(*sys.argv[1:])
