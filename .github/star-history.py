"""Draw the daily cumulative count of current GitHub stars, without storing user details."""
from collections import Counter
from datetime import date, timedelta
import json
import math
import os
import sys
from urllib.error import HTTPError
from urllib.request import Request, urlopen


def star_days():
    repo = os.environ["GITHUB_REPOSITORY"]
    headers = {
        "Accept": "application/vnd.github.star+json",
        "Authorization": "Bearer " + os.environ["GITHUB_TOKEN"],
        "User-Agent": repo,
        "X-GitHub-Api-Version": "2022-11-28",
    }
    days = Counter()
    page = 1
    while True:
        url = f"https://api.github.com/repos/{repo}/stargazers?per_page=100&page={page}"
        try:
            with urlopen(Request(url, headers=headers), timeout=20) as response:
                rows = json.load(response)
        except HTTPError as err:
            body = err.read().decode("utf-8", errors="replace")
            print(f"GitHub stargazers API failed ({err.code}): {body}", file=sys.stderr)
            if page == 1:
                repo_url = f"https://api.github.com/repos/{repo}"
                repo_headers = {"Accept": "application/vnd.github+json", "User-Agent": repo}
                with urlopen(Request(repo_url, headers=repo_headers), timeout=20) as response:
                    info = json.load(response)
                count = int(info.get("stargazers_count", 0))
                if count > 0:
                    days[date.today()] = count
                return days
            raise
        for row in rows:
            starred_at = row.get("starred_at")
            if starred_at:
                days[date.fromisoformat(starred_at[:10])] += 1
        if len(rows) < 100:
            return days
        page += 1


def chart(days):
    total = sum(days.values())
    start = min(days, default=date.today()) - timedelta(days=1)
    end = max(days, default=start) + timedelta(days=1)
    span = max(1, (end - start).days)
    step = max(1, math.ceil(total / 4))
    ceiling = max(step, math.ceil(total / step) * step)
    svg = ['''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 320" role="img">
<title>Campus Code stars by date (UTC)</title>
<rect width="880" height="320" rx="18" fill="#10182e"/>
<g font-family="Segoe UI,Arial,sans-serif" fill="#c8d5ee" font-size="15">
<text x="56" y="46" fill="white" font-size="22" font-weight="bold">Campus Code</text>''',
           f'<text x="824" y="46" text-anchor="end" fill="#92bdff" font-size="20">{total} GitHub star{"s" if total != 1 else ""}</text>']
    for n in range(0, ceiling + 1, step):
        y = round(255 - n / ceiling * 170)
        svg.append(f'<path d="M58 {y}H824" stroke="#293956"/><text x="40" y="{y+5}" text-anchor="end">{n}</text>')
    ticks = min(span, 4)
    for i in range(ticks + 1):
        offset = round(i * span / ticks)
        day = start + timedelta(days=offset)
        x = round(58 + 766 * offset / span)
        anchor = "start" if i == 0 else "end" if i == ticks else "middle"
        svg.append(f'<text x="{x}" y="292" text-anchor="{anchor}">{day:%d %b %Y}</text>')
    path = "M58 255"
    count = 0
    for day, change in sorted(days.items()):
        count += change
        x = round(58 + 766 * (day - start).days / span, 2)
        y = round(255 - 170 * count / ceiling, 2)
        path += f"H{x}V{y}"
    path += "H824"
    svg.append(f'<path d="{path}V255H58Z" fill="#477cf9" opacity=".16"/>')
    svg.append(f'<path d="{path}" stroke="#76acff" stroke-width="4" fill="none" stroke-linejoin="round"/>')
    svg.append("</g></svg>")
    return "\n".join(svg)


if __name__ == "__main__":
    print(chart(star_days()))
