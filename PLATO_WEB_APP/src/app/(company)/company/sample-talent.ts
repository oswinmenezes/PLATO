import { roles, type Student, type Talent } from "./talent";

const campuses = [
  "Cedar Valley Tech",
  "Northbridge College",
  "Lotus Hills Institute",
  "Silverlake College",
  "Meridian Tech",
  "Westhaven University",
  "Greenfield Institute",
  "Pinecrest College",
];
const first =
  "Ananya Arjun Diya Rohan Kavya Aditya Meera Ishaan Priya Dev Aisha Nikhil Tara Kabir Sneha Aryan Mira Kiran Neha Aman".split(
    " ",
  );
const last =
  "Rao Shah Nair Iyer Patel Singh Joshi Menon Verma Das Reddy Kapoor Bose Kumar Sharma Gupta".split(" ");

// Stable, fictional records. Each campus covers all four roles, even after filtering.
export function sampleTalent(): Talent {
  const students: Student[] = [];
  let seed = 71;
  function random(limit: number) {
    seed = (seed * 16807) % 2147483647;
    return Math.floor((seed / 2147483647) * limit);
  }
  campuses.forEach((college, campus) => {
    for (let j = 0; j < sizes[campus]; j++) {
      const i = students.length;
      const strength = 52 + random(44) - campus * 2;
      const score = () => Math.min(100, strength + random(23) - 11);
      const partial = random(9) === 0;
      const role = j % roles.length;
      students.push({
        id: "sample-" + i,
        college,
        collegeId: "campus-" + campus,
        name: first[i % first.length] + " " + last[(Math.floor(i / first.length) + i * 3) % last.length],
        role: roles[role][0],
        rank: null,
        saved: false,
        skills: Array.from({ length: 6 }, (_, k) => (partial && k >= 2 ? null : score())),
        github: score() * 6 + random(210),
        leetcode: score() * 4 + random(150),
        mock: partial ? null : score(),
        assessment: partial ? null : score(),
        badges:
          strength >= 65
            ? [
                ["React", "TypeScript"],
                ["Python", "Machine learning"],
                ["AWS", "Linux"],
                ["Docker", "CI/CD"],
              ][role]
            : [],
      });
    }
  });
  students.sort((a, b) => (b.assessment ?? 0) - (a.assessment ?? 0));
  students.forEach((student, i) => {
    student.rank = 1 + i * 7 + random(6);
    student.saved = [1, 4, 7, 12].includes(i);
  });
  return { students, targets: null };
}
const sizes = [38, 31, 28, 37, 32, 26, 34, 29];

export function resolveTalent(live: Talent | null) {
  if (live?.students?.length) return { data: live, preview: false };
  return { data: sampleTalent(), preview: true };
}
