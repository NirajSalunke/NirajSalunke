import { fetchWithRetry, getToken } from "./client.mjs";

const API = "https://api.github.com";
const PAGE_SIZE = 100;
const dateString = (date) => date.toISOString().slice(0, 10);
const contributionTotal = (days) => days.reduce((total, day) => total + day.contributionCount, 0);

async function github(path) {
  const token = getToken();
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "profile-cards" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetchWithRetry(`${API}${path}`, { headers }, { retries: 1 });
  if (!response.ok) throw new Error(`GitHub REST ${path}: HTTP ${response.status}`);
  return response.json();
}

function attribute(tag, key) {
  return tag.match(new RegExp(`\\b${key}="([^"]+)"`))?.[1];
}

// The public profile fragment is the source of day-level counts without a personal token.
// GitHub ties each dated cell to a tooltip, which carries the count rather than the color level.
export function calendarDays(html) {
  const counts = new Map();
  for (const [, tag, label] of html.matchAll(/(<tool-tip\b[^>]*>)([^<]+)<\/tool-tip>/gi)) {
    const count = label.trim().match(/^(No|[\d,]+) contributions? on /i)?.[1];
    if (count) counts.set(attribute(tag, "for"), count.toLowerCase() === "no" ? 0 : Number(count.replaceAll(",", "")));
  }
  const days = [];
  for (const [tag] of html.matchAll(/<td\b[^>]*\bdata-date="\d{4}-\d{2}-\d{2}"[^>]*>/gi)) {
    const date = attribute(tag, "data-date");
    const contributionCount = counts.get(attribute(tag, "id"));
    if (!Number.isSafeInteger(contributionCount)) throw new Error(`Missing contribution count for ${date}`);
    days.push({ date, contributionCount, weekday: new Date(`${date}T00:00:00Z`).getUTCDay() });
  }
  if (!days.length) throw new Error("GitHub calendar returned no dated cells");
  return days.sort((a, b) => a.date.localeCompare(b.date));
}

async function calendar(login, search = "") {
  const response = await fetchWithRetry(`https://github.com/users/${login}/contributions${search}`, {
    headers: { "Accept-Language": "en-US", "User-Agent": "profile-cards" },
  }, { retries: 1 });
  if (!response.ok) throw new Error(`GitHub contribution calendar: HTTP ${response.status}`);
  return calendarDays(await response.text());
}

async function repositories(login) {
  const repos = [];
  let page = 1;
  for (;;) {
    const batch = await github(`/users/${login}/repos?type=owner&per_page=${PAGE_SIZE}&page=${page}`);
    repos.push(...batch);
    if (batch.length < PAGE_SIZE) return repos.filter((repo) => !repo.private);
    page++;
  }
}

async function search(query, page = 1, perPage = PAGE_SIZE) {
  const result = await github(`/search/issues?q=${encodeURIComponent(query)}&per_page=${perPage}&page=${page}`);
  if (result.incomplete_results) throw new Error("GitHub returned incomplete issue search results");
  return result;
}

async function publicPullRequests(login) {
  const query = `is:pr is:public author:${login}`;
  const queryOutside = `${query} -user:${login}`;
  const outside = await search(queryOutside);
  if (outside.total_count > 1000) throw new Error("Public pull request search exceeded GitHub's result limit");
  const results = [...outside.items];
  for (let page = 2; results.length < outside.total_count; page++) {
    const batch = (await search(queryOutside, page)).items;
    if (!batch.length) throw new Error("Public pull request results changed during pagination");
    results.push(...batch);
  }
  const repos = new Map();
  let merged = 0;
  for (const item of results) {
    const name = item.repository_url.slice(`${API}/repos/`.length);
    const repo = repos.get(name) || { name, owner: name.split("/")[0], prs: 0, merged: 0 };
    repo.prs++;
    if (item.pull_request?.merged_at) {
      repo.merged++;
      merged++;
    }
    repos.set(name, repo);
  }
  const ranked = [...repos.values()].sort((a, b) => b.prs - a.prs || a.name.localeCompare(b.name));
  return { opened: results.length, merged, repoCount: ranked.length, top: ranked.slice(0, 8), orgs: [...new Set(ranked.map((repo) => repo.owner))].slice(0, 6) };
}

const repoCard = (repo) => ({
  name: repo.name, url: repo.html_url, description: repo.description,
  language: repo.language, stars: repo.stargazers_count, pushedAt: repo.pushed_at?.slice(0, 10),
});

export async function collectPublic(profile) {
  const login = profile.handle;
  const now = new Date();
  const [user, repos, days] = await Promise.all([
    github(`/users/${login}`), repositories(login), calendar(login),
  ]);
  const years = Array.from({ length: now.getUTCFullYear() - Number(user.created_at.slice(0, 4)) + 1 }, (_, i) => Number(user.created_at.slice(0, 4)) + i);
  const yearly = await Promise.all(years.map(async (year) => {
    const last = year === now.getUTCFullYear() ? dateString(now) : `${year}-12-31`;
    const days = await calendar(login, `?from=${year}-01-01&to=${last}`);
    return { year, count: contributionTotal(days.filter((day) => day.date.startsWith(`${year}-`))) };
  }));

  const authored = repos.filter((repo) => !repo.fork);
  // Public search can fail independently of the calendar. Retain the last good data in the caller.
  let oss = null;
  try {
    oss = await publicPullRequests(login);
  } catch (error) {
    console.error(`Public pull request collection failed: ${error.message}`);
  }
  // Equal weight for each non-fork repository's primary language, clearly labeled on the card.
  const publicLanguages = authored.filter((repo) => repo.language).map((repo) => ({
    weight: 1, edges: [{ size: 1, node: { name: repo.language } }],
  }));
  const excluded = new Set((profile.latest_repo_exclude || []).map((name) => name.toLowerCase()));
  const featured = new Set(profile.projects.map((project) => project.repo?.toLowerCase()).filter(Boolean));
  const eligible = authored.filter((repo) => !excluded.has(repo.name.toLowerCase()))
    .sort((a, b) => String(b.pushed_at).localeCompare(String(a.pushed_at)));
  const projects = Object.fromEntries(repos.filter((repo) => featured.has(repo.full_name.toLowerCase())).map((repo) =>
    [profile.projects.find((project) => project.repo?.toLowerCase() === repo.full_name.toLowerCase()).repo, repoCard(repo)]
  ));
  return {
    login, source: "public", createdAt: user.created_at, followers: user.followers, following: user.following,
    yearly, oss, wakatime: null, latestRepo: eligible[0] ? repoCard(eligible[0]) : null, projects,
    allTime: { contributions: yearly.reduce((total, year) => total + year.count, 0) },
    recent: { contributions: contributionTotal(days), days },
    repos: {
      total: repos.length, public: repos.length,
      stars: repos.reduce((total, repo) => total + repo.stargazers_count, 0),
      forks: repos.reduce((total, repo) => total + repo.forks_count, 0),
      publicLanguages,
    },
  };
}
