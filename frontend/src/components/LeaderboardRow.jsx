import { useNavigate } from "react-router-dom";
import Avatar from "./Avatar";
import RankMovement from "./RankMovement";
import AnimatedNumber from "./AnimatedNumber";
import { formatNumber } from "../lib/utils";
import { LeetCodeIcon, CodeforcesIcon, HackerRankIcon, CodeChefIcon, GeeksforGeeksIcon } from "./PlatformIcons";

function RankBadge({ rank }) {
  if (rank <= 3) {
    return <span className={`rank-pill top-${rank}`}>{rank}</span>;
  }
  return <span className="rank-pill">{rank}</span>;
}

export default function LeaderboardRow({ student, index = 0 }) {
  const navigate = useNavigate();
  const go = () => navigate(`/student/${student.sicId}`);

  return (
    <tr
      onClick={go}
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && go()}
      aria-label={`View ${student.name}'s public profile`}
      style={{ "--i": index }}
    >
      <td className="rank-cell">
        <span className="rank-with-movement">
          <RankBadge rank={student.rank} />
          <RankMovement change={student.rankChange} />
        </span>
      </td>
      <td>
        <div className="student-cell">
          <Avatar src={student.profilePicture} name={student.name} size={38} />
          <div>
            <div className="student-name" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              {student.name}
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4, opacity: 0.9 }}>
                {student.leetcodeUsername && <span title={`LeetCode: @${student.leetcodeUsername}`}><LeetCodeIcon size={14} /></span>}
                {student.codeforcesUsername && <span title={`Codeforces: @${student.codeforcesUsername}`}><CodeforcesIcon size={14} /></span>}
                {student.hackerrankUsername && <span title={`HackerRank: @${student.hackerrankUsername}`}><HackerRankIcon size={14} /></span>}
                {student.codechefUsername && <span title={`CodeChef: @${student.codechefUsername}`}><CodeChefIcon size={14} /></span>}
                {student.geeksforgeeksUsername && <span title={`GeeksforGeeks: @${student.geeksforgeeksUsername}`}><GeeksforGeeksIcon size={14} /></span>}
              </span>
            </div>
            <div className="student-sic">{student.sicId}</div>
          </div>
        </div>
      </td>
      <td>{Number(student.year) === 5 ? "IMCA Final" : `Year ${student.year}`}</td>
      <td>{formatNumber(student.easySolved)}</td>
      <td>{formatNumber(student.mediumSolved)}</td>
      <td>{formatNumber(student.hardSolved)}</td>
      <td
        className="points-cell"
        title={`Points Breakdown: LC ${student.leetcodePoints || 0} | CF ${student.codeforcesPoints || 0} | HR ${student.hackerrankPoints || 0} | CC ${student.codechefPoints || 0} | GFG ${student.geeksforgeeksPoints || 0}`}
      >
        <AnimatedNumber value={student.totalPoints ?? student.points ?? student.leetcodePoints} />
      </td>
    </tr>
  );
}

export function StudentCardRow({ student, index = 0 }) {
  const navigate = useNavigate();
  const go = () => navigate(`/student/${student.sicId}`);

  return (
    <div
      className="card student-card"
      role="button"
      tabIndex={0}
      onClick={go}
      onKeyDown={(e) => e.key === "Enter" && go()}
      style={{ "--i": index }}
    >
      <span className="rank-with-movement">
        <RankBadge rank={student.rank} />
        <RankMovement change={student.rankChange} />
      </span>
      <Avatar src={student.profilePicture} name={student.name} size={44} />
      <div className="student-card-body">
        <div className="student-name" style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {student.name}
          <span style={{ display: "inline-flex", alignItems: "center", gap: 3, opacity: 0.9 }}>
            {student.leetcodeUsername && <span title="LeetCode"><LeetCodeIcon size={12} /></span>}
            {student.codeforcesUsername && <span title="Codeforces"><CodeforcesIcon size={12} /></span>}
            {student.hackerrankUsername && <span title="HackerRank"><HackerRankIcon size={12} /></span>}
            {student.codechefUsername && <span title="CodeChef"><CodeChefIcon size={12} /></span>}
            {student.geeksforgeeksUsername && <span title="GeeksforGeeks"><GeeksforGeeksIcon size={12} /></span>}
          </span>
        </div>
        <div className="student-card-meta">
          <span>{student.sicId}</span>
          <span>{Number(student.year) === 5 ? "IMCA Final" : `Year ${student.year}`}</span>
        </div>
      </div>
      <div className="student-card-points">
        <span
          className="points-cell"
          title={`Points: LC ${student.leetcodePoints || 0} | CF ${student.codeforcesPoints || 0} | HR ${student.hackerrankPoints || 0} | CC ${student.codechefPoints || 0} | GFG ${student.geeksforgeeksPoints || 0}`}
        >
          <AnimatedNumber value={student.totalPoints ?? student.points ?? student.leetcodePoints} />
        </span>
        <span className="solved-label">{formatNumber(student.totalSolved)} solved</span>
      </div>
    </div>
  );
}
