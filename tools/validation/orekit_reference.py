"""Rebuild the inertial reference vectors with Orekit, without executing the JS models."""
import argparse
import json
import math
import os
from pathlib import Path

import jdk4py
import orekit_jpype

os.environ["JAVA_HOME"] = str(jdk4py.JAVA_HOME)
orekit_jpype.initVM(vmargs="--enable-native-access=ALL-UNNAMED")

from org.hipparchus.ode.nonstiff import DormandPrince853Integrator
from org.orekit.forces.gravity import J2OnlyPerturbation
from org.orekit.frames import FramesFactory
from org.orekit.orbits import KeplerianOrbit, OrbitType, PositionAngleType
from org.orekit.propagation import SpacecraftState
from org.orekit.propagation.analytical import KeplerianPropagator
from org.orekit.propagation.analytical.tle import TLE, TLEPropagator
from org.orekit.propagation.numerical import NumericalPropagator
from org.orekit.time import AbsoluteDate, ConstantOffsetTimeScale, TimeOffset

TARGET = Path(__file__).resolve().parents[2] / "studio" / "reference.js"
START, END = "/* OREKIT:BEGIN */", "/* OREKIT:END */"
MU = 398600.4418e9  # m³/s²
EPOCH = AbsoluteDate.J2000_EPOCH
FRAME = FramesFactory.getEME2000()
TIMES = [0, 731.5, 3600, 7200, 21600, 86400]
CIRCLE = dict(h=550, e=0, i=53, o=0, w=0, u=0)
ELLIPSE = dict(h=1200, e=0.06, i=98, o=45, w=35, u=63)
# Vallado et al., AIAA 2006-6753, SGP4-VER.TLE, satellite 06251.
LINES = [
    "1 06251U 62025E   06176.82412014  .00008885  00000-0  12808-3 0  3985",
    "2 06251  58.0579  54.0425 0030035 139.1568 221.1854 15.56387291  6774",
]


def vectors(propagator, epoch, frame):
    # Orekit uses SI. Store the common output in metres and metres per second.
    result = []
    for t in TIMES:
        pv = propagator.getPVCoordinates(epoch.shiftedBy(float(t)), frame)
        values = [*pv.getPosition().toArray(), *pv.getVelocity().toArray()]
        result.append([t, *(round(x, 7 if i < 3 else 10) for i, x in enumerate(values))])
    return result


def states(elements, j2):
    inc, raan, argp, nu = [math.radians(elements[k]) for k in ("i", "o", "w", "u")]
    orbit = KeplerianOrbit(
        1000.0 * (6371 + elements["h"]), float(elements["e"]), inc, argp, raan, nu,
        PositionAngleType.TRUE, FRAME, EPOCH, MU,
    )
    if not j2:
        return vectors(KeplerianPropagator(orbit), EPOCH, FRAME)
    # NumericalPropagator supplies Newtonian attraction. Add the sole perturbation.
    integrator = DormandPrince853Integrator(0.001, 30.0, 1e-11, 1e-13)
    prop = NumericalPropagator(integrator)
    prop.setOrbitType(OrbitType.CARTESIAN)
    prop.setInitialState(SpacecraftState(orbit))
    prop.addForceModel(J2OnlyPerturbation(MU, 6378136.3, 1.08262668e-3, FRAME))
    return vectors(prop, EPOCH, FRAME)


def generate():
    jar = str(AbsoluteDate.class_.getProtectionDomain().getCodeSource().getLocation())
    if not jar.endswith("/orekit-13.1.9.jar"):
        raise RuntimeError("Expected Orekit 13.1.9. Check requirements.txt.")
    # IERS: UTC = TAI - 33 s throughout the fixed 2006-06-25/26 case.
    # This constant is specific to these dates. No Earth-orientation files are used.
    utc = ConstantOffsetTimeScale("UTC2006", TimeOffset(-33.0))
    tle = TLE(*LINES, utc)
    if not str(tle.getDate().toString(utc)).startswith("2006-06-25T19:46:43.980096"):
        raise ValueError("Unexpected TLE epoch")
    prop = TLEPropagator.selectExtrapolator(tle)
    return {
        "kepler": dict(initial=ELLIPSE, rows=states(ELLIPSE, False)),
        "j2": dict(initial=CIRCLE, rows=states(CIRCLE, True)),
        "j2-eccentric": dict(initial=ELLIPSE, rows=states(ELLIPSE, True)),
        "sgp4": dict(initial=LINES, rows=vectors(prop, tle.getDate(), prop.getFrame())),
    }


def render(data):
    blocks = []
    for key, value in data.items():
        rows = ",\n".join("        " + json.dumps(row, allow_nan=False) for row in value["rows"])
        blocks.append(
            f'    "{key}": {{\n      "initial": {json.dumps(value["initial"])},\n'
            f'      "rows": [\n{rows}\n      ]\n    }}'
        )
    return "\n  {\n" + ",\n".join(blocks) + "\n  }\n  "


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="replace only the reference data")
    options = parser.parse_args()
    before, block = TARGET.read_text(encoding="utf-8").split(START)
    old, after = block.split(END)
    data = generate()
    if options.write:
        TARGET.write_text(before + START + render(data) + END + after, encoding="utf-8", newline="\n")
        print("Updated", TARGET)
        return
    saved = json.loads(old)
    if saved.keys() != data.keys():
        raise ValueError("Reference case IDs differ")
    for key, case in data.items():
        previous = saved[key]
        if case["initial"] != previous["initial"]:
            raise ValueError(f"{key}: initial states differ")
        for a, b in zip(case["rows"], previous["rows"], strict=True):
            dr = math.dist(a[1:4], b[1:4])
            dv = math.dist(a[4:], b[4:])
            if not (a[0] == b[0] and dr <= 1e-4 and dv <= 1e-7):
                raise ValueError(f"{key} t={a[0]} s: {dr} m, {dv} m/s")
        print(key, "OK")


if __name__ == "__main__":
    main()
