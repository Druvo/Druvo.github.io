#!/usr/bin/env python3
"""Build index.html from data.json + template.html.  Edit those two, never index.html.

    python build.py            # offline, reuses stats.json
    python build.py --fetch    # also refresh star count and latest release from GitHub
"""
import html, json, os, sys, urllib.request
from datetime import date, datetime, timezone
from pathlib import Path

ROOT = Path(__file__).parent
REPO = "Druvo/stillopen"
MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
e = lambda s: html.escape(s, quote=True)


def month(v, today):
    if not v:
        return today.year * 12 + today.month - 1
    y, m = map(int, v.split("-"))
    return y * 12 + m - 1


def label(v):
    y, m = map(int, v.split("-"))
    return f"{MONTHS[m - 1]} {y}"


def span(n):
    """Months, counting both ends, as '2 yrs 9 mos'."""
    y, m = divmod(n, 12)
    parts = [f"{y} yr{'s' if y != 1 else ''}"] if y else []
    if m or not y:
        parts.append(f"{m} mo{'s' if m != 1 else ''}")
    return " ".join(parts)


def months_in(ranges, today):
    seen = set()
    for f, t in ranges:
        seen.update(range(month(f, today), month(t, today) + 1))
    return len(seen)


def duration(f, t, today):
    return f'<span data-from="{f}" data-to="{t}">{span(month(t, today) - month(f, today) + 1)}</span>'


def fetch_stats(old):
    def get(path):
        req = urllib.request.Request(f"https://api.github.com/repos/{REPO}{path}",
                                     headers={"User-Agent": "site-build"})
        if os.environ.get("GITHUB_TOKEN"):
            req.add_header("Authorization", "Bearer " + os.environ["GITHUB_TOKEN"])
        with urllib.request.urlopen(req, timeout=20) as r:
            return json.load(r)

    new = dict(old)
    try:
        new["stars"] = int(get("")["stargazers_count"])
        rel = get("/releases/latest")
        new["release"] = {"tag": rel["tag_name"], "url": rel["html_url"], "date": rel["published_at"][:10]}
    except Exception as err:  # keep the last known numbers
        print("GitHub fetch failed:", err, file=sys.stderr)
    return new


def card(p):
    shot = p.get("shot")
    out = [f'<article class="project" data-tech="{e("|".join(p["tech"]))}">\n<h4>{e(p["title"])}'
           + (" <em>live</em>" if p.get("live") else "") + "</h4>\n",
           f'<div class="body{"" if shot else " noshot"}"><div><p>{e(p["text"])}</p>']
    if p.get("points"):
        out.append("<ul>" + "".join(f"<li>{e(x)}</li>" for x in p["points"]) + "</ul>")
    out.append(f'<p class="tech">{e(p["techLine"])}</p>')
    if p.get("link"):
        out.append(f'<p><a href="{e(p["link"]["url"])}" target="_blank" rel="noopener">{e(p["link"]["label"])}</a></p>')
    out.append("</div>")
    if shot:
        out.append(f'<a class="shot" href="{e(shot)}"><img src="{e(shot)}" alt="Screenshot of {e(p["title"])}" loading="lazy"></a>')
    out.append("</div></article>")
    return "".join(out)


def build(data, stats, template, today):
    jobs = data["jobs"]  # oldest last on the page: newest first
    oldest = sorted(jobs, key=lambda j: j["from"])
    first = int(oldest[0]["from"][:4])
    years = today.year - first + 1
    lanes = "".join(
        f'<a class="{j["id"]}" href="#{j["id"]}" data-from="{j["from"]}" data-to="{j["to"]}" '
        f'style="left:{(month(j["from"], today) - first * 12) / (years * 12) * 100:.2f}%;'
        f'width:{(month(j["to"], today) - month(j["from"], today) + 1) / (years * 12) * 100:.2f}%">'
        f'<b>{e(j["short"])}</b></a>' for j in oldest)
    chart = (f' style="--years:{years};--step:{100 / years:.3f}%"><div class="lanes">{lanes}</div>'
             '<div class="years" aria-hidden="true">'
             + "".join(f"<span>{first + i}</span>" for i in range(years)))

    sections = []
    for j in jobs:
        role = j["roles"][-1]
        when = f'{label(j["from"])} to {label(j["to"]) if j["to"] else "now"}'
        who = (f'<h3>{e(j["heading"])}</h3><p>{e(role["title"])}, {when}</p>'
               f'<p class="dur">{duration(j["from"], j["to"], today)}</p>')
        if len(j["roles"]) > 1:
            who += (f'<p class="dur">{e(role["title"].split()[0])} for '
                    f'{duration(role["from"], role["to"], today)}</p>')
        sections.append(
            f'<section class="span {j["id"]}" id="{j["id"]}">\n<div class="row"><div class="who">{who}</div></div>\n'
            f'<p class="note">{e(j["note"])}</p><div class="cards">{"".join(map(card, j["projects"]))}</div></section>')

    used = {t for j in jobs for p in j["projects"] for t in p["tech"]}
    used |= {t for p in data["alsoBuilt"] for t in p["tech"]}
    skills = "".join(
        f'<dt>{e(g["group"])}</dt><dd>' + " ".join(
            f'<button type="button" data-skill="{e(s)}" aria-pressed="false">{e(s)}</button>'
            if s in used else f"<span>{e(s)}</span>" for s in g["items"]) + "</dd>"
        for g in data["skills"])

    ranges = [(j["from"], j["to"]) for j in jobs]
    total = (f'<span data-ranges="{",".join(f"{f}:{t}" for f, t in ranges)}">'
             f'{span(months_in(ranges, today))}</span>')
    stars = f'{stats["stars"]} GitHub stars'
    if stats.get("release"):
        r = stats["release"]
        stars += f' · <a href="{e(r["url"])}">latest release {e(r["tag"])}</a>'

    out = template
    for key, value in {"chart": chart, "experience": "".join(sections),
                       "also": "".join(map(card, data["alsoBuilt"])), "skills": skills,
                       "total": total, "stars": stars}.items():
        token = "{{" + key + "}}"
        assert token in out, token
        out = out.replace(token, value)
    return out


if __name__ == "__main__":
    read = lambda n: (ROOT / n).read_text(encoding="utf-8")
    stats = json.loads(read("stats.json"))
    if "--fetch" in sys.argv:
        stats = fetch_stats(stats)
        (ROOT / "stats.json").write_text(json.dumps(stats, indent=1) + "\n", encoding="utf-8", newline="\n")
    page = build(json.loads(read("data.json")), stats, read("template.html"), datetime.now(timezone.utc).date())
    (ROOT / "index.html").write_text(page, encoding="utf-8", newline="\n")
    print("index.html built")
