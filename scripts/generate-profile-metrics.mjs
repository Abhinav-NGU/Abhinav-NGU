import { mkdir, writeFile } from "node:fs/promises";

const username = "Abhinav-NGU";
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error("GITHUB_TOKEN is required");

const query = `
query {
  viewer {
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
    }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false, orderBy: { field: UPDATED_AT, direction: DESC }) {
      totalCount
      nodes {
        name
        stargazerCount
        forkCount
        primaryLanguage { name color }
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name color } }
        }
      }
    }
  }
  repository(owner: "Abhinav-NGU", name: "Omni-Graph") {
    name
    description
    url
    stargazerCount
    forkCount
    updatedAt
    primaryLanguage { name color }
    issues(states: OPEN) { totalCount }
  }
}`;

const response = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "Abhinav-NGU-profile-metrics"
  },
  body: JSON.stringify({ query })
});
if (!response.ok) throw new Error(`GitHub API failed: ${response.status} ${await response.text()}`);
const payload = await response.json();
if (payload.errors?.length) throw new Error(JSON.stringify(payload.errors));
const { viewer } = payload.data;
const repos = viewer.repositories.nodes;
const contributions = viewer.contributionsCollection;
const totalStars = repos.reduce((sum, repo) => sum + repo.stargazerCount, 0);
const totalForks = repos.reduce((sum, repo) => sum + repo.forkCount, 0);
const totalCommits = contributions.totalCommitContributions;
const totalPRs = contributions.totalPullRequestContributions;
const totalIssues = contributions.totalIssueContributions;

const languages = new Map();
for (const repo of repos) {
  for (const edge of repo.languages.edges) {
    const current = languages.get(edge.node.name) ?? { bytes: 0, color: edge.node.color ?? "#38BDF8" };
    current.bytes += edge.size;
    languages.set(edge.node.name, current);
  }
}
const languageRows = [...languages.entries()]
  .sort((a, b) => b[1].bytes - a[1].bytes)
  .slice(0, 8);
const languageTotal = languageRows.reduce((sum, [, item]) => sum + item.bytes, 0) || 1;

const esc = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
const fmt = (value) => Number(value).toLocaleString("en-US");
const shell = (width, height, title, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#111827"/><stop offset="1" stop-color="#0B1220"/></linearGradient><linearGradient id="accent" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#38BDF8"/><stop offset="1" stop-color="#818CF8"/></linearGradient></defs>
<rect width="${width}" height="${height}" rx="18" fill="url(#bg)" stroke="#263449"/>
<text x="28" y="38" fill="#F8FAFC" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="17" font-weight="700">${esc(title)}</text>
${body}
</svg>`;

const statItems = [
  ["PUBLIC REPOSITORIES", fmt(viewer.repositories.totalCount)],
  ["STARS EARNED", fmt(totalStars)],
  ["FORKS", fmt(totalForks)],
  ["COMMITS THIS YEAR", fmt(totalCommits)],
  ["PULL REQUESTS", fmt(totalPRs)],
  ["ISSUES OPENED", fmt(totalIssues)]
];
const statBody = statItems.map(([label, value], i) => {
  const x = 28 + (i % 3) * 210;
  const y = 83 + Math.floor(i / 3) * 88;
  return `<g><rect x="${x}" y="${y}" width="190" height="68" rx="10" fill="#172235" stroke="#29384D"/><text x="${x + 14}" y="${y + 25}" fill="#94A3B8" font-family="Inter,Arial,sans-serif" font-size="10" letter-spacing="1">${label}</text><text x="${x + 14}" y="${y + 52}" fill="#E2E8F0" font-family="Inter,Arial,sans-serif" font-size="22" font-weight="700">${value}</text></g>`;
}).join("");
const statsSvg = shell(680, 275, "GITHUB OVERVIEW", `${statBody}<text x="28" y="258" fill="#64748B" font-family="Inter,Arial,sans-serif" font-size="10">Public repositories · contribution totals for the current year · refreshed daily</text>`);

let offset = 0;
const palette = languageRows.map(([name, item]) => {
  const pct = item.bytes / languageTotal * 100;
  const width = 624 * pct / 100;
  const rect = `<rect x="${28 + offset}" y="82" width="${Math.max(0, width)}" height="12" fill="${esc(item.color)}"/>`;
  offset += width;
  return { name, color: item.color, pct };
}).join("");
const languageLegend = languageRows.map(([name, item], i) => {
  const x = 28 + (i % 2) * 310;
  const y = 125 + Math.floor(i / 2) * 34;
  const pct = item.bytes / languageTotal * 100;
  return `<circle cx="${x + 5}" cy="${y - 4}" r="5" fill="${esc(item.color)}"/><text x="${x + 18}" y="${y}" fill="#CBD5E1" font-family="Inter,Arial,sans-serif" font-size="12">${esc(name)}</text><text x="${x + 280}" y="${y}" fill="#94A3B8" font-family="Inter,Arial,sans-serif" font-size="12" text-anchor="end">${pct.toFixed(1)}%</text>`;
}).join("");
const languagesSvg = shell(680, 285, "MOST USED LANGUAGES", `<clipPath id="bar"><rect x="28" y="82" width="624" height="12" rx="6"/></clipPath><g clip-path="url(#bar)">${languageRows.map(([name, item]) => `<rect x="${28 + languageRows.slice(0, languageRows.findIndex(([n]) => n === name)).reduce((s, [, v]) => s + 624 * v.bytes / languageTotal, 0)}" y="82" width="${624 * item.bytes / languageTotal}" height="12" fill="${esc(item.color)}"/>`).join("")}</g>${languageLegend}<text x="28" y="267" fill="#64748B" font-family="Inter,Arial,sans-serif" font-size="10">Calculated from language bytes across your public, non-fork repositories · refreshed daily</text>`);

const omni = payload.data.repository;
if (!omni) throw new Error("Could not find public repository Abhinav-NGU/Omni-Graph");
const updated = new Date(omni.updatedAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
const omniBody = `
<text x="28" y="75" fill="#CBD5E1" font-family="Inter,Arial,sans-serif" font-size="13">${esc(omni.description || "GraphRAG · Knowledge Graphs · Agentic AI")}</text>
<rect x="28" y="101" width="624" height="1" fill="#29384D"/>
<g font-family="Inter,Arial,sans-serif">
<text x="28" y="137" fill="#94A3B8" font-size="10" letter-spacing="1">PRIMARY LANGUAGE</text><text x="28" y="163" fill="#F8FAFC" font-size="17" font-weight="700">${esc(omni.primaryLanguage?.name || "Not specified")}</text>
<text x="245" y="137" fill="#94A3B8" font-size="10" letter-spacing="1">STARS</text><text x="245" y="163" fill="#F8FAFC" font-size="17" font-weight="700">${fmt(omni.stargazerCount)}</text>
<text x="385" y="137" fill="#94A3B8" font-size="10" letter-spacing="1">FORKS</text><text x="385" y="163" fill="#F8FAFC" font-size="17" font-weight="700">${fmt(omni.forkCount)}</text>
<text x="525" y="137" fill="#94A3B8" font-size="10" letter-spacing="1">OPEN ISSUES</text><text x="525" y="163" fill="#F8FAFC" font-size="17" font-weight="700">${fmt(omni.issues.totalCount)}</text>
</g>
<rect x="28" y="190" width="624" height="1" fill="#29384D"/>
<text x="28" y="220" fill="#64748B" font-family="Inter,Arial,sans-serif" font-size="11">Last repository update: ${esc(updated)}</text>
<text x="652" y="220" fill="#38BDF8" font-family="Inter,Arial,sans-serif" font-size="11" text-anchor="end">OPEN REPOSITORY ↗</text>
<text x="28" y="250" fill="#94A3B8" font-family="Inter,Arial,sans-serif" font-size="11">GraphRAG · Neo4j · Qdrant · Ollama · LangGraph · FastAPI</text>`;
const omniSvg = shell(680, 275, "OMNIGRAPH / PROJECT SNAPSHOT", omniBody);

const activityResponse = await fetch("https://api.github.com/repos/Abhinav-NGU/Omni-Graph/stats/commit_activity", {
  headers: {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "Abhinav-NGU-profile-metrics"
  }
});
let weeklyActivity = [];
if (activityResponse.status === 200) {
  weeklyActivity = await activityResponse.json();
} else if (activityResponse.status === 202) {
  console.log("GitHub is calculating OmniGraph commit activity; graph will populate on a later refresh.");
} else {
  console.log("OmniGraph activity endpoint unavailable:", activityResponse.status);
}
const values = Array.isArray(weeklyActivity) ? weeklyActivity.slice(-52).map(w => Number(w.total || 0)) : [];
const maxActivity = Math.max(1, ...values);
const chartX = 38, chartY = 91, chartW = 604, chartH = 112;
const points = values.map((value, index) => {
  const x = chartX + (values.length <= 1 ? chartW : index * chartW / (values.length - 1));
  const y = chartY + chartH - (value / maxActivity) * chartH;
  return [x, y];
});
const line = points.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
const area = points.length ? `${line} L ${points[points.length - 1][0].toFixed(1)} ${(chartY + chartH).toFixed(1)} L ${points[0][0].toFixed(1)} ${(chartY + chartH).toFixed(1)} Z` : "";
const activityBody = `
<g stroke="#263449" stroke-width="1"><line x1="${chartX}" y1="${chartY}" x2="${chartX + chartW}" y2="${chartY}"/><line x1="${chartX}" y1="${chartY + chartH/2}" x2="${chartX + chartW}" y2="${chartY + chartH/2}"/><line x1="${chartX}" y1="${chartY + chartH}" x2="${chartX + chartW}" y2="${chartY + chartH}"/></g>
${points.length ? `<path d="${area}" fill="#38BDF8" opacity=".12"/><path d="${line}" fill="none" stroke="#38BDF8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` : `<text x="340" y="150" fill="#94A3B8" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="13">Activity data is being prepared by GitHub. Check again on the next refresh.</text>`}
<text x="28" y="245" fill="#64748B" font-family="Inter,Arial,sans-serif" font-size="10">Weekly commits · last 52 weeks · ${fmt(values.reduce((sum, value) => sum + value, 0))} commits in returned activity</text>`;
const activitySvg = shell(680, 275, "OMNIGRAPH / COMMIT ACTIVITY", activityBody);

await mkdir("assets", { recursive: true });
await Promise.all([
  writeFile("assets/github-stats.svg", statsSvg),
  writeFile("assets/top-languages.svg", languagesSvg),
  writeFile("assets/omnigraph-card.svg", omniSvg),
  writeFile("assets/omnigraph-activity.svg", activitySvg)
]);
console.log("Generated profile metrics:", { repositories: repos.length, languages: languageRows.length, commitsLast12Months: totalCommits, omniGraphStars: omni.stargazerCount, omniGraphWeeklyPoints: values.length });
