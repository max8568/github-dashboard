const BATCH_SIZE = 50;

export function buildRepoQuery(names) {
  const fields = names.map((full, i) => {
    const [owner, name] = full.split("/");
    return `r${i}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { nameWithOwner stargazerCount description url primaryLanguage { name } }`;
  });
  return `query { ${fields.join(" ")} }`;
}

// Keyed by the repo's current name: GitHub resolves a renamed repo's old name too.
export function parseRepoResponse(names, json) {
  const repos = {};
  const renames = {};
  names.forEach((full, i) => {
    const r = json.data?.[`r${i}`];
    if (!r) return;
    repos[r.nameWithOwner] = {
      url: r.url,
      description: r.description || "",
      language: r.primaryLanguage?.name || "",
      stars: r.stargazerCount,
    };
    if (r.nameWithOwner !== full) renames[full] = r.nameWithOwner;
  });
  return { repos, renames };
}

async function fetchBatch(token, batch) {
  const ATTEMPTS = 3;
  for (let attempt = 1; ; attempt++) {
    let failure;
    try {
      const res = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "User-Agent": "github-dashboard",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query: buildRepoQuery(batch) }),
      });
      if (!res.ok) failure = `HTTP ${res.status}`;
      else {
        const json = await res.json();
        if (json.data) return json;
        failure = `no data (${JSON.stringify(json.errors ?? null).slice(0, 200)})`;
      }
    } catch (e) {
      failure = e.message;
    }
    if (attempt >= ATTEMPTS) throw new Error(`graphql: ${failure}`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}

export async function fetchRepoInfo(token, names) {
  const repos = {};
  const renames = {};
  for (let i = 0; i < names.length; i += BATCH_SIZE) {
    const batch = names.slice(i, i + BATCH_SIZE);
    const out = parseRepoResponse(batch, await fetchBatch(token, batch));
    Object.assign(repos, out.repos);
    Object.assign(renames, out.renames);
  }
  return { repos, renames };
}
