// Loads the public contribution calendar of the last year, one entry per day, oldest first.
export async function fetchDays(username) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is not set");
  const query = `query($login: String!) {
    user(login: $login) {
      contributionsCollection { contributionCalendar { weeks { contributionDays { date contributionCount } } } }
    }
  }`;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables: { login: username } }),
  });
  if (!res.ok) throw new Error(`GitHub API responded ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.errors) throw new Error(`GitHub API error: ${JSON.stringify(json.errors)}`);
  return json.data.user.contributionsCollection.contributionCalendar.weeks
    .flatMap((week) => week.contributionDays)
    .map(({ date, contributionCount }) => ({ date, count: contributionCount }));
}

export const sumCounts = (days) => days.reduce((sum, { count }) => sum + count, 0);
