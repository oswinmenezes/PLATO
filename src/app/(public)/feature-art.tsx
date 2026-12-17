import type { SelfServiceAccountType } from "@/modules/identity/schemas";

const ink = "currentColor";
const paper = "var(--card)";

export function FeatureArt({ role }: { role: SelfServiceAccountType }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 148"
      className="h-36 w-full"
      stroke={ink}
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill={paper}
    >
      <ellipse cx="120" cy="125" rx="86" ry="5" fill={ink} opacity=".08" stroke="none" />
      {role === "student" && (
        <>
          <rect x="51" y="36" width="132" height="79" rx="6" fill={ink} />
          <rect x="56" y="41" width="122" height="69" rx="2" />
          <path d="M36 115h162l-7 7H43z" />
          <path d="M104 115h26" strokeWidth="4" />
          <circle cx="117" cy="66" r="11" />
          <path d="M106 66a11 11 0 0 1 22 0q-8-1-11-6-3 5-11 6ZM94 95a23 15 0 0 1 46 0Z" fill={ink} />
          <path d="M154 20h43a7 7 0 0 1 7 7v23a7 7 0 0 1-7 7h-23l-14 11V57h-6a7 7 0 0 1-7-7V27a7 7 0 0 1 7-7Z" />
          <path d="M162 36v5m7-10v15m7-20v25m7-19v13m7-10v7" strokeWidth="3" />
          <path d="m39 46-9-3m15-6-6-9m15 1-1-8" fill="none" />
        </>
      )}
      {role === "org_staff" && (
        <>
          <path d="M48 56 116 21l68 35z" fill={ink} />
          <path d="m69 50 47-24 47 24" stroke={paper} fill="none" />
          <circle cx="116" cy="41" r="4" stroke={paper} />
          <path d="M51 56h130v7H51zM51 109h130v7H51zM44 116h144v7H44z" />
          {[60, 92, 124, 156].map((x) => (
            <g key={x}>
              <path d={`M${x} 63h16v46h-16z`} />
              <path d={`M${x + 4} 68v36m5-36v36`} strokeWidth="1.5" />
            </g>
          ))}
          <path
            d="M177 68q11 8 24 8v15q0 21-24 32-24-11-24-32V76q13 0 24-8Z"
            stroke={paper}
            strokeWidth="7"
            fill={ink}
          />
          <path d="m166 93 8 8 14-16" stroke={paper} strokeWidth="4" fill="none" />
        </>
      )}
      {role === "company_staff" && (
        <>
          {[-13, 12, 0].map((angle, i) => (
            <g
              key={angle}
              transform={`translate(${[-27, 27, 0][i]} ${i === 2 ? 0 : 9}) rotate(${angle} 111 70)`}
            >
              <rect x="75" y="20" width="74" height="96" rx="5" />
              <circle cx="112" cy="45" r="9" />
              <path d="M94 67q1-12 18-12t18 12Z" fill={ink} />
              <path d="M89 79h46M89 89h46M89 99h25" />
            </g>
          ))}
          <path d="m174 100 20 20" strokeWidth="11" />
          <circle cx="157" cy="83" r="25" strokeWidth="5" />
          <path d="m145 84 8 8 16-18" strokeWidth="4" fill="none" />
        </>
      )}
    </svg>
  );
}
