import { Link } from "react-router-dom";
import { Trophy, Zap, ShieldCheck, Info } from "lucide-react";
import Elias from "../components/ui/elias-author-hero";

const DEVELOPER = {
  name: "Niraj Mallik",
  role: "Full-stack Developer",
  bio: "Built Campus Code end-to-end — backend, frontend, Redis caching, multi-platform sync, and the ranking engine in between.",
  photo: "https://img.magnific.com/free-vector/young-man-traditional-attire_1308-173539.jpg?semt=ais_hybrid&w=740&q=80",
  linkedin: "https://linkedin.com/in/nirajmallik",
  whatsapp: "https://wa.me/+919337237089"
};

const CAMPUS_BOOKS = [
  {
    label: "Scoring Engine",
    title: "1 / 2 / 3 Points",
    coverLines: ["DIFFICULTY", "WEIGHTED", "SCORING"],
    topics: ["LeetCode", "Codeforces", "GfG"],
    art: "sunrise",
    colors: { cover: "#14468f", type: "#ffffff", spine: "#0d3568" },
    chapter: "Pillar 01",
    chapterTitle: "Merit-First Points",
    text: "Easy problems earn 1 pt, Medium 2 pts, and Hard 3 pts across all 5 platforms — rewarding real algorithmic depth."
  },
  {
    label: "Auto Sync",
    title: "2-Hour Cycle",
    coverLines: ["CHUNKED", "2-HOUR", "SYNC"],
    topics: ["GraphQL", "Rate-Safe", "Cron"],
    art: "lamp",
    colors: { cover: "#0f172a", type: "#f8fafc", spine: "#14468f" },
    chapter: "Pillar 02",
    chapterTitle: "Zero Scrape Lag",
    text: "Bounded background workers refresh stats every 2 hours while respecting strict platform rate limits."
  },
  {
    label: "Redis Cache",
    title: "Sub-10ms Reads",
    coverLines: ["REDIS", "SINGLE", "FLIGHT"],
    topics: ["TTL Cache", "MongoDB", "Coalesce"],
    art: "path",
    colors: { cover: "#1e3a8a", type: "#ffffff", spine: "#e08c1f" },
    chapter: "Pillar 03",
    chapterTitle: "High Concurrency",
    text: "Fault-tolerant Redis TTL caching with single-flight request coalescing and instant invalidation on rank updates."
  },
  {
    label: "Campus Integrity",
    title: "Locked Handles",
    coverLines: ["SILICON", "VERIFIED", "ARENA"],
    topics: ["@silicon.ac.in", "OTP", "Fair Play"],
    art: "days",
    colors: { cover: "#172554", type: "#f1f5f9", spine: "#14468f" },
    chapter: "Pillar 04",
    chapterTitle: "Locked Profiles",
    text: "OTP authentication locked to @silicon.ac.in emails ensures every rank on the leaderboard is earned fairly."
  }
];

const CODER_LETTER = {
  eyebrow: "Note to Coders",
  greeting: "Dear Silicon Coder,",
  stamp: "VERIFIED",
  postmark: "SILICON",
  seal: "CC",
  sealing: "Dispatching",
  counter: "Note",
  messages: [
    "Every Hard problem you struggle through today builds the intuition that cracks tomorrow's interview.",
    "Consistency beats intensity. One solved problem a day compounds into 365 steps ahead.",
    "Don't compare your Day 1 to someone else's Day 300 — keep syncing, keep climbing."
  ]
};

export default function About() {
  return (
    <div>
      <Elias
        name={{ first: "NIRAJ", last: "MALLIK" }}
        intro={{
          roles: ["Full-stack Developer", "Silicon University", "Creator of Campus Code"],
          headline: ["Building Silicon's", "Coding Arena."],
          description: DEVELOPER.bio
        }}
        portrait={{
          src: DEVELOPER.photo,
          alt: DEVELOPER.name,
          width: 740,
          height: 740
        }}
        books={CAMPUS_BOOKS}
        bookCard={{
          href: "#scoring-rules",
          open: "Open",
          close: "Close and view next pillar",
          folio: "Campus Code"
        }}
        letter={CODER_LETTER}
        socialLinks={[
          { label: "LinkedIn", href: DEVELOPER.linkedin },
          { label: "WhatsApp", href: DEVELOPER.whatsapp }
        ]}
        showNavbar={false}
        showSplash={true}
      />

      <div id="scoring-rules" className="page container" style={{ maxWidth: 760, margin: "0 auto", paddingTop: 40 }}>
        <div className="page-header">
          <span className="eyebrow">Platform Guide</span>
          <h2>What is Campus Code?</h2>
          <p>
            Campus Code is Silicon University's competitive coding leaderboard. It tracks registered students'
            progress across LeetCode, Codeforces, HackerRank, CodeChef, and GeeksforGeeks, combining them into live campus-wide and
            year-wise rankings — by composite points, by platform, and head-to-head.
          </p>
        </div>

        <div className="card card-padded" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ display: "flex", gap: 14 }}>
            <Trophy size={20} color="var(--gold)" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Points that reward genuine problem-solving</strong>
              <p className="text-secondary" style={{ fontSize: 14, marginTop: 4 }}>
                Scored on a clean 1, 2, and 3 point model across all 5 platforms to reflect real algorithmic capability:
              </p>
              <ul className="text-secondary" style={{ fontSize: 13, marginTop: 8, paddingLeft: 18, lineHeight: 1.6 }}>
                <li><strong>LeetCode:</strong> Easy (1 pt), Medium (2 pts), Hard (3 pts).</li>
                <li><strong>Codeforces:</strong> Rating &le; 1200 (1 pt), 1201–1699 (2 pts), &ge; 1700 (3 pts).</li>
                <li><strong>GeeksforGeeks:</strong> Easy (1 pt), Medium (2 pts), Hard (3 pts). Basic &amp; School award 0 pts.</li>
                <li><strong>CodeChef:</strong> Quantized integer scoring based on the student's public <strong>Profile Contest Rating</strong>: Profile Contest Rating &lt; 700 (or unrated practice) awards 1 pt for every 10 solved problems. Profile Contest Rating 700–1599 awards 1 pt for every 4 solved problems. Profile Contest Rating &ge; 1600 awards 1 pt for each question (2 pts for every 2 questions). All scores are strictly integer-quantized with zero decimals.</li>
                <li><strong>HackerRank:</strong> Verified Easy (1 pt), Medium (2 pts), Hard (3 pts).</li>
              </ul>
            </div>
          </div>
          <div style={{ display: "flex", gap: 14 }}>
            <Zap size={20} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Synced, not scraped live</strong>
              <p className="text-secondary" style={{ fontSize: 14, marginTop: 4 }}>
                Stats refresh across all platforms at most once every 2 hours, keeping the leaderboard
                accurate while respecting platform rate limits.
              </p>
            </div>
          </div>
          <div style={{ display: "flex", gap: 14 }}>
            <ShieldCheck size={20} color="var(--success)" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Silicon University only &amp; Locked Profiles</strong>
              <p className="text-secondary" style={{ fontSize: 14, marginTop: 4 }}>
                Sign-in is restricted to <code>@silicon.ac.in</code> emails. To maintain competitive integrity,
                platform handles lock once linked — only an administrator can change or unlock handles.
              </p>
            </div>
          </div>
          <div style={{ display: "flex", gap: 14 }}>
            <Info size={20} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Do College / Institute Contests Count?</strong>
              <p className="text-secondary" style={{ fontSize: 14, marginTop: 4 }}>
                Questions solved in college-organized or internal contests (such as campus lab tests or custom institute contest links on HackerRank, CodeChef, or Codeforces) <strong>do not count toward Campus Code points</strong>:
              </p>
              <ul className="text-secondary" style={{ fontSize: 13, marginTop: 8, paddingLeft: 18, lineHeight: 1.6 }}>
                <li>
                  <strong>1. Public API Isolation:</strong> Third-party platforms isolate internal contests under custom domains, which do not increment your public profile problem counts on platform APIs.
                </li>
                <li>
                  <strong>2. Fair Play &amp; Anti-Cheating:</strong> Prevents artificial point-farming via private mock contests with trivial problems. Campus Code strictly tracks verified global public problem archives and official global rated contests.
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 28, textAlign: "center" }}>
          <Link to="/" className="btn btn-primary">
            View the Leaderboard
          </Link>
        </div>
      </div>
    </div>
  );
}
