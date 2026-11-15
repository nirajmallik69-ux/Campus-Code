import { Link } from "react-router-dom";

function Section({ id, title, children }) {
  return (
    <section id={id} style={{ marginBottom: 32 }}>
      <h2 style={{ fontSize: 19, marginBottom: 10 }}>{title}</h2>
      <div style={{ color: "var(--text-secondary)", fontSize: 14.5, lineHeight: 1.75 }}>{children}</div>
    </section>
  );
}

export default function Terms() {
  return (
    <div className="page container terms-page" style={{ maxWidth: 760, margin: "0 auto" }}>
      <div className="page-header">
        <span className="eyebrow">Legal</span>
        <h1>Terms & Conditions and Registration Agreement</h1>
        <p>
          By creating a Campus Code account, you agree to the terms below. Please read them carefully,
          especially the sections regarding public visibility, locked coding handles, and automatic account deletion upon graduation.
        </p>
      </div>

      <Section title="1. Introduction and acceptance">
        <p>
          Campus Code ("the Platform," "we," "us") is the competitive programming leaderboard built exclusively for
          students of Silicon University, operated by the <strong>SWITCH</strong> club. By creating an account or logging in,
          you agree to these Terms & Conditions in full. If you do not agree with any part of these terms, do not register for
          or use the Platform.
        </p>
      </Section>

      <Section title="2. Eligibility">
        <p>Registration and participation are strictly limited to individuals who:</p>
        <ul>
          <li>Are currently enrolled students of Silicon University, and</li>
          <li>
            Have active access to a valid institutional <code>@silicon.ac.in</code> email address, which is used to
            verify identity via a secure one-time passcode (OTP).
          </li>
        </ul>
        <p>
          Attempting to register with an email address that does not belong to you, or using non-university credentials,
          constitutes a serious breach of platform integrity and will result in immediate disqualification and account termination.
        </p>
      </Section>

      <Section title="3. Account registration and accuracy of information">
        <p>When completing your profile, you agree to provide truthful, accurate, and current information, including:</p>
        <ul>
          <li>Your full legal name</li>
          <li>Your university Student Identification Code (SIC ID)</li>
          <li>Your current academic year (Year 1 to Year 4 for B.Tech, Year 1 to 2 for MCA, Year 1 to 5 for IMCA)</li>
          <li>Your registered academic branch (e.g., Computer Science and Engineering, EEE, VLSI, ECE, IMCA, MCA)</li>
          <li>A valid WhatsApp contact number for university coding communications</li>
          <li>At least one valid coding profile handle: LeetCode, Codeforces, HackerRank, CodeChef, or GeeksforGeeks</li>
        </ul>
        <p style={{ marginTop: 12 }}>
          <strong>Locked Fields & Competitive Integrity Policy:</strong><br />
          To prevent leaderboard manipulation, score forging, or account swapping, your <strong>institutional email address, SIC ID, and linked coding handles (LeetCode, Codeforces, HackerRank, CodeChef, GeeksforGeeks)</strong> are permanently locked to your account once submitted.
          You cannot change or unlink these handles on your own. If a correction is genuinely required (e.g. typographical error upon initial registration), you must contact a platform administrator with verification.
        </p>
      </Section>

      <Section title="4. What data we collect">
        <div className="table-responsive" style={{ margin: "0 -4px", padding: "0 4px", overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
          <table className="leaderboard-table terms-table" style={{ marginBottom: 0, minWidth: 480 }}>
            <thead>
              <tr>
                <th>Data</th>
                <th>Collected when</th>
                <th>Purpose</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Institutional Email Address</td>
                <td>Registration / Login</td>
                <td>Passwordless OTP authentication and identity verification</td>
              </tr>
              <tr>
                <td>Name, SIC ID, Year, Branch, WhatsApp</td>
                <td>Profile Onboarding</td>
                <td>Profile identity, batch filtering, and official club contact</td>
              </tr>
              <tr>
                <td>Coding Handles (LeetCode, Codeforces, HackerRank, CodeChef, GeeksforGeeks)</td>
                <td>Onboarding & Account Settings</td>
                <td>Querying public competitive programming statistics</td>
              </tr>
              <tr>
                <td>Solve Counts, Ratings, Difficulty Tiers, Points</td>
                <td>Automated Recurring Sync</td>
                <td>Calculating campus-wide and batch leaderboard rankings</td>
              </tr>
              <tr>
                <td>Terms Acceptance Timestamp</td>
                <td>Onboarding Completion</td>
                <td>Legal compliance and audit record</td>
              </tr>
              <tr>
                <td>Profile Picture (optional)</td>
                <td>User Upload</td>
                <td>Display on your public profile and leaderboard</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p style={{ marginTop: 16 }}>
          We do not store passwords. Authentication is entirely passwordless using short-lived cryptographic one-time codes delivered to your institutional inbox.
        </p>
      </Section>

      <Section title="5. Scoring model and competitive integrity">
        <p>
          Your statistics are retrieved to calculate your total Campus Points using a standardized 1, 2, and 3 point difficulty model across all integrated platforms:
        </p>
        <ul>
          <li><strong>Easy Problems / Introductory Tier:</strong> 1 point each</li>
          <li><strong>Medium Problems / Intermediate Tier:</strong> 2 points each</li>
          <li><strong>Hard Problems / Advanced Tier:</strong> 3 points each</li>
        </ul>
        <p style={{ marginTop: 10 }}>
          <strong>Platform-Specific Integrity & Anti-Spam Rules:</strong>
        </p>
        <ul>
          <li><strong>LeetCode:</strong> Scored directly according to official Easy (1 pt), Medium (2 pts), and Hard (3 pts) difficulty tags.</li>
          <li><strong>Codeforces:</strong> Problem rating ≤ 1200 yields 1 pt (Easy), 1201–1699 yields 2 pts (Medium), and ≥ 1700 yields 3 pts (Hard).</li>
          <li><strong>GeeksforGeeks:</strong> Easy (1 pt), Medium (2 pts), and Hard (3 pts). Submissions in the Basic and School categories award 0 points.</li>
          <li><strong>CodeChef:</strong> Quantized tier scoring based on the student's public <strong>Profile Contest Rating</strong> and solve volume: Profile Contest Rating &lt; 700 (or unrated practice) awards 1 pt for every 10 solved problems. Profile Contest Rating 700–1599 awards 1 pt for every 4 solved problems. Profile Contest Rating ≥ 1600 awards 1 pt for each question (2 pts for every 2 questions). All points are strictly quantized as integers with zero decimals.</li>
          <li><strong>HackerRank:</strong> Scored across difficulty tiers: Easy (1 pt), Medium (2 pts), and Hard (3 pts).</li>
        </ul>
        <p style={{ marginTop: 14 }}>
          <strong>Institute & College-Organized Contests (Non-Counting Policy):</strong>
        </p>
        <p>
          Problems solved during internal college contests, lab tests, or institute-hosted challenges (e.g., custom contests on HackerRank, CodeChef, or Codeforces) <strong>do not count toward Campus Code points</strong>. This policy is governed by two technical and integrity reasons:
        </p>
        <ul>
          <li>
            <strong>1. Public API Isolation:</strong> Third-party coding platforms isolate private or college-level contests under custom contest domains. Solutions submitted within these private contest environments do not update the student's global public profile problem counts retrieved via public platform APIs.
          </li>
          <li>
            <strong>2. Fair Play & Anti-Cheating:</strong> Allowing unverified or private contests would enable artificial score farming (e.g., creating trivial "Hello World" questions to claim thousands of illegitimate points). Campus Code strictly tracks verified, global public problem archives (LeetCode Problemset, HackerRank Practice tracks, Codeforces Problemset, GfG Practice, CodeChef public problems) and official global rated contests.
          </li>
        </ul>
        <p style={{ marginTop: 10 }}>
          We do not sell, rent, or monetize your personal data, nor is it ever shared with third-party advertisers.
        </p>
      </Section>

      <Section title="6. What is publicly visible">
        <p>
          <strong>The following information is publicly visible to all visitors of the Platform:</strong> your name, SIC ID, academic year, academic branch, linked coding platform usernames (with direct profile links), solved problem breakdowns, calculated points, global ranks/ratings, campus & batch ranks, and profile picture.
        </p>
        <p>
          <strong>Information that is never made public:</strong> your email address, your WhatsApp number, and administrative session tokens.
        </p>
        <p>
          By creating an account, you explicitly consent to this public visibility for the duration of your active account.
        </p>
      </Section>

      <Section title="7. Third-party platform services">
        <p>Operating Campus Code relies on limited interactions with external services:</p>
        <ul>
          <li><strong>LeetCode, Codeforces, HackerRank, CodeChef & GeeksforGeeks</strong> — public API queries and profile endpoints to retrieve public problem solve statistics.</li>
          <li><strong>Cloudinary</strong> — secure storage and optimization of optional profile avatars.</li>
          <li><strong>Brevo / Nodemailer</strong> — delivery of transactional OTP authentication emails.</li>
          <li><strong>MongoDB Atlas & Render</strong> — encrypted database storage and web application hosting.</li>
        </ul>
      </Section>

      <Section title="8. Synchronization frequency and accuracy">
        <p>
          Student statistics sync automatically on a scheduled 2-hour rotation.
          Because statistics are fetched from external APIs with rate limits and caching, stats may experience brief delays.
          Campus Code does not guarantee continuous uninterrupted real-time parity with third-party platform servers.
        </p>
      </Section>

      <Section title="9. Acceptable use and code of conduct">
        <p>You agree to adhere to academic and competitive honesty. You agree not to:</p>
        <ul>
          <li>Impersonate another student or provide coding handles that do not belong to you.</li>
          <li>Share or transfer accounts to artificially inflate campus standings.</li>
          <li>Deploy bots, automated crawlers, or denial-of-service scripts against Platform infrastructure.</li>
          <li>Attempt unauthorized access to administrative functions or other users' sessions.</li>
        </ul>
        <p>
          Violations of this code of conduct will result in immediate disqualification, removal from leaderboards, and permanent revocation of platform access.
        </p>
      </Section>

      <Section title="10. Academic progression and graduation policy">
        <p style={{ color: "var(--text-primary)", fontWeight: 600 }}>
          Annual Academic Session Progression & Graduation:
        </p>
        <p>
          In alignment with Silicon University's academic calendar, automated academic year progression takes place on <strong>August 10</strong> each year:
        </p>
        <ul>
          <li><strong>SIC-Based Batch Progression:</strong> Academic standing and batch years are determined directly from the university SIC ID prefix (e.g. 25 = 2025 admission year) and stream code.</li>
          <li><strong>B.Tech Students (Regular & Lateral Entry):</strong> Regular B.Tech students advance through Years 1 to 4; Lateral Entry students (SIC ending with 'L') enter directly into Year 2 and advance through Year 4. All B.Tech students graduate and are permanently removed after completing Year 4.</li>
          <li><strong>MCA Students:</strong> Complete a 2-year curriculum (Years 1 and 2), graduating and permanently removed after completing Year 2.</li>
          <li><strong>IMCA Students:</strong> Complete a 5-year curriculum (Years 1 through 5), graduating and permanently removed after completing Year 5.</li>
          <li><strong>Graduation & Account Removal:</strong> When students complete their final academic year, automated graduation takes place on August 10. All account data — including cached statistics, solve histories, and profile media — will be permanently and irreversibly removed to keep active leaderboards accurate.</li>
        </ul>
        <p>
          This automated process ensures that campus leaderboards remain focused on active students and adheres to strict data minimization principles.
        </p>
      </Section>

      <Section title="11. Contact, corrections, and admin requests">
        <p>
          If you notice an error in your academic year, need to correct a locked username, or wish to request early account closure, please reach out to the development team or campus administrators via the details provided on the{" "}
          <Link to="/dashboard" style={{ color: "var(--accent)", fontWeight: 600 }}>
            Dashboard page
          </Link>
          .
        </p>
      </Section>

      <Section title="12. Disclaimers">
        <ul>
          <li>
            <strong>Independent Platform:</strong> Campus Code is an independent student initiative developed by the SWITCH club. It is not officially endorsed by, partnered with, or sponsored by LeetCode LLC, Codeforces, HackerRank, CodeChef, or GeeksforGeeks.
          </li>
          <li>
            <strong>As-Is Provision:</strong> The Platform is provided on an "as is" and "as available" basis without express or implied warranties of 100% uninterrupted uptime.
          </li>
        </ul>
      </Section>

      <Section title="13. Modifications to terms">
        <p>
          These terms may be revised periodically to reflect new platform capabilities or university guidelines.
          Continued use of Campus Code after changes are posted constitutes acceptance of the updated terms.
        </p>
      </Section>

      <Section title="14. Governing jurisdiction">
        <p>These terms and conditions are governed by and construed in accordance with the laws of India.</p>
      </Section>

      <div style={{ textAlign: "center", marginTop: 40 }}>
        <Link to="/" className="btn btn-primary">
          Back to Leaderboard
        </Link>
      </div>
    </div>
  );
}
