// Stands in for the Codeforces API, so a replay sends nothing to the real one.
import http from "node:http";

const [, , port] = process.argv;
const problems = Array.from({ length: 60 }, (_, n) => ({
  contestId: 1900 + Math.floor(n / 3),
  index: "ABC"[n % 3],
  name: `Problem ${n}`,
  type: "PROGRAMMING",
  rating: [800, 1000, 1300][n % 3],
  tags: ["math", "greedy"],
}));

const ANSWERS = {
  "problemset.problems": () => ({
    problems,
    problemStatistics: problems.map(({ contestId, index }) => ({ contestId, index, solvedCount: 1000 })),
  }),
  "user.info": (query) =>
    (query.get("handles") ?? "").split(";").map((handle) => ({
      handle,
      rating: 1200,
      rank: "pupil",
      maxRating: 1250,
      maxRank: "pupil",
      avatar: "https://userpic.codeforces.org/no-avatar.jpg",
      titlePhoto: "https://userpic.codeforces.org/no-title.jpg",
    })),
  "user.status": () =>
    [4, 71, 115].map((contestId, n) => ({
      id: 900 + n,
      contestId,
      creationTimeSeconds: 1_790_000_000 + n,
      verdict: "OK",
      programmingLanguage: "C++17",
      author: { members: [] },
      problem: { contestId, index: "A", name: `${contestId}A`, rating: 800, tags: [] },
    })),
};

http
  .createServer((request, response) => {
    const url = new URL(request.url, "http://stub");
    const answer = ANSWERS[url.pathname.split("/").pop()];
    response.setHeader("content-type", "application/json");
    response.end(JSON.stringify({ status: "OK", result: answer ? answer(url.searchParams) : [] }));
  })
  .listen(Number(port), "127.0.0.1");
