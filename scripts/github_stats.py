"""Save public GitHub stats to data/github.json, which Hugo reads when it builds the site.

Runs daily from .github/workflows/github-stats.yml. To run it yourself:
    GITHUB_TOKEN=$(gh auth token) python scripts/github_stats.py
"""
import json
import os
import pathlib
import urllib.request

LOGIN = "peme969"
OUT = pathlib.Path(__file__).parent.parent / "data" / "github.json"
LEVELS = ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"]
QUERY = """
query($login: String!) {
  user(login: $login) {
    followers { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false,
                 orderBy: {field: STARGAZERS, direction: DESC}) {
      nodes { name description url stargazerCount forkCount pushedAt isArchived primaryLanguage { name color } }
    }
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date weekday contributionCount contributionLevel } }
      }
    }
  }
}"""


def fetch():
    request = urllib.request.Request(
        "https://api.github.com/graphql",
        json.dumps({"query": QUERY, "variables": {"login": LOGIN}}).encode(),
        {"Authorization": "Bearer " + os.environ["GITHUB_TOKEN"], "User-Agent": LOGIN},
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        answer = json.load(response)
    if answer.get("errors"):
        raise SystemExit(f"GitHub returned an error: {answer['errors']}")
    return answer["data"]["user"]


def tidy(user):
    calendar = user["contributionsCollection"]["contributionCalendar"]
    repos = [
        {
            "name": r["name"],
            "about": r["description"] or "",
            "url": r["url"],
            "stars": r["stargazerCount"],
            "forks": r["forkCount"],
            "updated": r["pushedAt"][:10],
            "language": (r["primaryLanguage"] or {}).get("name", ""),
            "color": (r["primaryLanguage"] or {}).get("color") or "",
        }
        for r in user["repositories"]["nodes"]
        if not r["isArchived"]
    ]
    return {
        "followers": user["followers"]["totalCount"],
        "stars": sum(r["stars"] for r in repos),
        "contributions": calendar["totalContributions"],
        "repos": repos,
        # [week, weekday, date, contributions, level 0-4]
        "days": [
            [w, d["weekday"], d["date"], d["contributionCount"], LEVELS.index(d["contributionLevel"])]
            for w, week in enumerate(calendar["weeks"])
            for d in week["contributionDays"]
        ],
    }


if __name__ == "__main__":
    stats = tidy(fetch())
    lines = [f"  {json.dumps(k)}: " + (
        "[\n" + ",\n".join("    " + json.dumps(x, ensure_ascii=False) for x in v) + "\n  ]" if isinstance(v, list) else json.dumps(v)
    ) for k, v in stats.items()]
    OUT.write_text("{\n" + ",\n".join(lines) + "\n}\n")
    print(f"{stats['contributions']} contributions, {stats['stars']} stars, {len(stats['repos'])} repos")
