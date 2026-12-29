"""Generate reference passes with independent spherical geometry and SciPy.

The lane in studio/contact.js contains only UTC-relative boundary times in seconds.
No JavaScript, browser, network, Earth-orientation downloads or external data required.
"""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import re

import numpy as np
from scipy.optimize import brentq


DAY = 86400
EPOCH = datetime(2027, 1, 1, tzinfo=timezone.utc)
J2000 = datetime(2000, 1, 1, 12, tzinfo=timezone.utc)
JD_DELTA = (EPOCH - J2000).total_seconds() / DAY
RADIUS = 6371.0
ORBIT = RADIUS + 550.0
N = np.sqrt(398600.4418 / ORBIT**3)
INCLINATION, LAT, LON, MASK = np.deg2rad([53, 35, 110, 10])
CASES = {
    # Number of planes and satellites per plane, initial RAAN and argument of latitude, F
    "single": (1, 1, 179, 51, 0),
    "B": (4, 6, 0, 0, 1),
    "C": (6, 4, 0, 0, 1),
}
PAGE = Path(__file__).resolve().parents[2] / "studio" / "contact.js"
BEGIN = "  // BEGIN SCIPY REFERENCE\n"
END = "  // END SCIPY REFERENCE"


def station_angle(t):
    """Same GMST convention as the lessons, evaluated from calendar seconds."""
    d = JD_DELTA + t / DAY
    century = d / 36525
    deg = (280.46061837 + 360.98564736629 * d
           + century**2 * (0.000387933 - century / 38710000))
    return LON + np.deg2rad(deg % 360)


def residual(theta, u):
    """Range vector in the station's north, east and up directions, in km."""
    along = ORBIT * np.cos(u)
    across = ORBIT * np.cos(INCLINATION) * np.sin(u)
    z = ORBIT * np.sin(INCLINATION) * np.sin(u)
    radial = along * np.cos(theta) + across * np.sin(theta)
    east = across * np.cos(theta) - along * np.sin(theta)
    north = z * np.cos(LAT) - radial * np.sin(LAT)
    up = z * np.sin(LAT) + radial * np.cos(LAT) - RADIUS
    return up - np.hypot(east, north) * np.tan(MASK)


def passes(case, scan_step):
    """Find each satellite's intervals separately, then form the union."""
    planes, slots, initial_raan, initial_u, phase = case
    grid = np.arange(0, DAY + scan_step, scan_step)
    angle = station_angle(grid)
    windows = []
    for plane in range(planes):
        raan = np.deg2rad(initial_raan + 360 * plane / planes)
        for slot in range(slots):
            u0 = np.deg2rad(initial_u + 360 * (plane * phase / planes + slot) / slots)

            def crossing(t):
                return residual(station_angle(t) - raan, N * t + u0)

            above = residual(angle - raan, N * grid + u0) >= 0
            times = [0.0] if above[0] else []
            for k in np.flatnonzero(above[1:] != above[:-1]):
                times.append(brentq(crossing, grid[k], grid[k + 1], xtol=1e-8))
            if above[-1]:
                times.append(float(DAY))
            assert len(times) % 2 == 0
            windows.extend(zip(times[::2], times[1::2]))
    merged = []
    for start, stop in sorted(windows):
        if merged and start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], stop)
        else:
            merged.append([start, stop])
    return np.array(merged)


def render():
    rows = []
    for name, case in CASES.items():
        values = passes(case, 0.5)
        np.testing.assert_allclose(values, passes(case, 1.0), rtol=0.0, atol=1e-6)
        starts, stops = values.T
        gaps = np.r_[starts, DAY] - np.r_[0, stops]
        print(name, len(starts), "windows, coverage %.8f%%, longest gap %.6f s"
              % (100 * np.sum(stops - starts) / DAY, np.max(gaps)))
        lines = [json.dumps(pair) for pair in np.round(values, 6).tolist()]
        rows.append(f"    {name}: [\n      " + ",\n      ".join(lines) + ",\n    ],")
    return "  const reference = {\n" + "\n".join(rows) + "\n  };\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="update the embedded fixture")
    args = parser.parse_args()
    prefix, fixture = PAGE.read_text(encoding="utf8").split(BEGIN)
    old, suffix = fixture.split(END)
    generated = render()
    if args.write:
        PAGE.write_text(prefix + BEGIN + generated + END + suffix, encoding="utf8")
    else:
        # Different BLAS/libm builds may round the last stored digit differently.
        def values(text):
            arrays = re.findall(r"    (\w+): \[\n(.*?)\n    \],", text, re.S)
            return {key: json.loads("[" + data.rstrip(",") + "]") for key, data in arrays}

        stored = values(old)
        fresh = values(generated)
        assert stored.keys() == fresh.keys() == CASES.keys()
        for key in CASES:
            np.testing.assert_allclose(stored[key], fresh[key], rtol=0, atol=2e-6)
