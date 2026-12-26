import { Link } from "react-router-dom";
import { Trophy, Lightning as Zap, ShieldCheck, LinkedinLogo as Linkedin, GithubLogo as Github, Globe, Info } from "@phosphor-icons/react";
import Avatar from "../components/Avatar";
import Contributors from "../components/Contributors";
import Elias from "../components/ui/elias-author-hero";
import CurvedLoop from "../components/ui/CurvedLoop";

const LEETCODE_PROBLEMS = [
  "Two Sum",
  "Add Two Numbers",
  "Longest Substring Without Repeating Characters",
  "Median of Two Sorted Arrays",
  "Longest Palindromic Substring",
  "Container With Most Water",
  "3Sum",
  "Valid Parentheses",
  "Merge Two Sorted Lists",
  "Merge k Sorted Lists",
  "Search in Rotated Sorted Array",
  "Combination Sum",
  "Trapping Rain Water",
  "Permutations",
  "Rotate Image",
  "Group Anagrams",
  "Maximum Subarray",
  "Spiral Matrix",
  "Jump Game",
  "Merge Intervals",
  "Unique Paths",
  "Climbing Stairs",
  "Edit Distance",
  "Minimum Window Substring",
  "Word Search",
  "Largest Rectangle in Histogram",
  "Validate Binary Search Tree",
  "Binary Tree Level Order Traversal",
  "Construct Binary Tree from Preorder and Inorder Traversal",
  "Best Time to Buy and Sell Stock",
  "Binary Tree Maximum Path Sum",
  "Valid Palindrome",
  "Word Ladder",
  "Longest Consecutive Sequence",
  "Clone Graph",
  "Word Break",
  "Linked List Cycle",
  "LRU Cache",
  "Maximum Product Subarray",
  "Find Minimum in Rotated Sorted Array",
  "Number of Islands",
  "Reverse Linked List",
  "Course Schedule",
  "Implement Trie",
  "Kth Largest Element in an Array",
  "Invert Binary Tree",
  "Lowest Common Ancestor of a Binary Tree",
  "Product of Array Except Self",
  "Serialize and Deserialize Binary Tree",
  "Longest Increasing Subsequence",
  "Coin Change",
  "House Robber",
  "Top K Frequent Elements",
  "Pacific Atlantic Water Flow",
  "Daily Temperatures",
  "Rotting Oranges",
  "Network Delay Time"
].join(" ✦ ");

const DEVELOPER = {
  name: "Niraj Mallik",
  role: "Full-stack Developer",
  bio: "Built Campus Code end-to-end — backend, frontend, and the leaderboard logic in between.",
  photo: "https://img.magnific.com/free-vector/young-man-traditional-attire_1308-173539.jpg?semt=ais_hybrid&w=740&q=80",
  linkedin: "https://linkedin.com/in/nirajmallik",
  whatsapp: "https://wa.me/+919337237089",
  github: "",
  website: ""
};

function WhatsAppIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

export default function About() {
  return (
    <div>
      <div style={{ position: "relative", overflow: "hidden" }}>
        <div
          aria-hidden="true"
          className="about-curved-loop"
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 0
          }}
        >
          <CurvedLoop
            marqueeText={LEETCODE_PROBLEMS}
            shape="wave"
            speed={1.2}
            curveAmount={180}
            direction="left"
            fontSize={26}
            fontWeight={600}
            letterSpacing={2}
            separator="✦"
            separatorColor="var(--accent)"
            color="var(--text-secondary)"
            edgeFade={0.22}
            scrollBoost={0.4}
            interactive={true}
            pauseOnHover={true}
          />
        </div>
        <div style={{ position: "relative", zIndex: 1 }}>
          <Elias
            name={{ first: "CAMPUS", last: "CODE" }}
            showNavbar={false}
            showSplash={true}
          />
        </div>
      </div>

      <div className="page container" style={{ maxWidth: 720, margin: "0 auto", paddingTop: "clamp(8px, 2vw, 24px)" }}>
        <div className="page-header">
          <span className="eyebrow">About</span>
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

        <h2 className="section-title">Meet the developer</h2>
        <p className="section-subtitle">The person behind Campus Code.</p>

        <div className="card card-padded" style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap" }}>
          <Avatar src={DEVELOPER.photo} name={DEVELOPER.name} size={64} />
          <div style={{ flex: 1, minWidth: 200 }}>
            <strong style={{ fontSize: 16 }}>{DEVELOPER.name}</strong>
            <p className="text-secondary" style={{ fontSize: 13.5, marginTop: 2 }}>{DEVELOPER.role}</p>
            <p className="text-secondary" style={{ fontSize: 14, marginTop: 8 }}>{DEVELOPER.bio}</p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {DEVELOPER.linkedin && (
              <a
                href={DEVELOPER.linkedin}
                target="_blank"
                rel="noreferrer"
                className="btn btn-secondary btn-sm"
                aria-label="LinkedIn profile"
              >
                <Linkedin size={15} /> LinkedIn
              </a>
            )}
            {DEVELOPER.whatsapp && (
              <a
                href={DEVELOPER.whatsapp}
                target="_blank"
                rel="noreferrer"
                className="btn btn-secondary btn-sm"
                aria-label="WhatsApp chat"
              >
                <WhatsAppIcon size={15} /> WhatsApp
              </a>
            )}
            {DEVELOPER.github && (
              <a
                href={DEVELOPER.github}
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost btn-sm"
                aria-label="GitHub profile"
              >
                <Github size={15} />
              </a>
            )}
            {DEVELOPER.website && (
              <a
                href={DEVELOPER.website}
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost btn-sm"
                aria-label="Personal website"
              >
                <Globe size={15} />
              </a>
            )}
          </div>
        </div>

        <Contributors />

        <div style={{ marginTop: 28, textAlign: "center" }}>
          <Link to="/" className="btn btn-primary">
            View the Leaderboard
          </Link>
        </div>
      </div>
    </div>
  );
}
