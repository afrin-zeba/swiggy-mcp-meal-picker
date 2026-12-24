"""Draws the button circle: one pen line going round almost twice, saved as two laps so CSS can draw them in turn.
Run from the repo root: python3 art-source/circle.py"""
import math

W, H, CX, CY = 160, 64, 80, 32


def pt(t):  # t: degrees clockwise from the top
    a, u = math.radians(t - 90), t / 360  # u: laps so far; each lap drifts right and grows taller, which keeps them apart
    x = (70.5 + 1.2 * math.sin(a * 2 + 1)) * math.cos(a)
    y = (23 + 3.2 * u + 0.6 * math.sin(a * 2)) * math.sin(a)
    tilt = math.radians(-7 + 5 * u)
    return (CX - 4 + 5 * u + x * math.cos(tilt) - y * math.sin(tilt),
            CY + 1.6 - u + x * math.sin(tilt) * 0.55 + y * math.cos(tilt))


def above_centre(t):  # the CSS mask sweeps from straight up, so laps must join there
    lo, hi = t - 40, t + 40
    for _ in range(50):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if pt(m)[0] < CX else (lo, m)
    return lo


START, JOIN = above_centre(0), above_centre(360)
END = JOIN + 312
num = lambda v: f"{v:.1f}".rstrip("0").rstrip(".")


def curve(o):
    r = ""
    for i in range(len(o) - 1):
        p0, p1, p2, p3 = o[max(i - 1, 0)], o[i], o[i + 1], o[min(i + 2, len(o) - 1)]
        c = [p1[k] + (p2[k] - p0[k]) / 6 for k in (0, 1)] + [p2[k] - (p3[k] - p1[k]) / 6 for k in (0, 1)]
        r += "C" + " ".join(map(num, [*c, *p2]))
    return r


def lap(name, a, b, n=40):
    left, right = [], []
    for i in range(n + 1):
        t = a + (b - a) * i / n
        g = (t - START) / (END - START)
        w = 0.95 * min(1, 0.45 + g * 25) * min(1, 0.35 + (1 - g) * 18)
        (x, y), p, q = pt(t), pt(t - 0.5), pt(t + 0.5)
        dx, dy = q[0] - p[0], q[1] - p[1]
        d = math.hypot(dx, dy)
        left.append((x - dy / d * w, y + dx / d * w))
        right.insert(0, (x + dy / d * w, y - dx / d * w))
    xs, ys = zip(*left, *right)
    assert 0 <= min(xs) and max(xs) <= W and 0 <= min(ys) and max(ys) <= H, (min(xs), max(xs), min(ys), max(ys))
    at = lambda p: f"{num(p[0])} {num(p[1])}"
    path = f"M{at(left[0])}{curve(left)}L{at(right[0])}{curve(right)}z"
    with open(f"public/art/{name}.svg", "w") as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="none"><path fill="#1f5c3d" d="{path}"/></svg>\n')


lap("circle-1", START, JOIN)
lap("circle-2", JOIN, END)
