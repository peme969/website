"""Save stars, forks and languages of public repos to data/github.json, which Hugo reads when it builds the site.

Runs daily from .github/workflows/github-stats.yml. To run it yourself:
    GITHUB_TOKEN=$(gh auth token) python scripts/github_stats.py
"""
import json
import os
import pathlib
import urllib.request

LOGIN = "peme969"
OUT = pathlib.Path(__file__).parent.parent / "data" / "github.json"
QUERY = """
query($login: String!) {
  user(login: $login) {
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false,
                 orderBy: {field: STARGAZERS, direction: DESC}) {
      nodes { name description url stargazerCount forkCount pushedAt isArchived primaryLanguage { name color } }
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
    return [
        {
            "name": r["name"],
            "about": r["description"] or "",
            "url": r["url"],
            "stars": r["stargazerCount"],
            "forks": r["forkCount"],
            "updated": r["pushedAt"][:7],
            "language": (r["primaryLanguage"] or {}).get("name", ""),
            "color": (r["primaryLanguage"] or {}).get("color") or "",
        }
        for r in user["repositories"]["nodes"]
        if not r["isArchived"]
    ]


if __name__ == "__main__":
    repos = tidy(fetch())
    lines = ",\n".join("    " + json.dumps(r, ensure_ascii=False) for r in repos)
    OUT.write_text('{\n  "repos": [\n' + lines + "\n  ]\n}\n")
    print(f"{len(repos)} repos, {sum(r['stars'] for r in repos)} stars")
