import { Eye, FileCheck2 } from "lucide-react";
import { roles, type Role } from "./ledger";

export function Avatar({ role }: { role: Role }) {
  const n = roles.indexOf(role);
  return (
    <span className={"avatar a" + n}>
      {n > 3 ? (
        n === 4 ? (
          <Eye />
        ) : (
          <FileCheck2 />
        )
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          shapeRendering="crispEdges"
          aria-hidden="true"
        >
          <path
            d={
              [
                "M5 3l4 3 3-4 3 4 4-3v5H5z",
                "M11 4h2v5h-2zM10 2h4v3h-4z",
                "M5 4h3v4H5zm11 0h3v4h-3z",
                "M7 3h10v2H7zm3 2h4v3h-4z",
              ][n]
            }
          />
          <path d="M5 8h14v2h2v8h-2v2H5v-2H3v-8h2zM1 11h2v5H1zm20 0h2v5h-2z" />
          <path
            d={
              n === 2 ? "M6 11h5v4H6zm7 0h5v4h-5z" : "M7 11h3v4H7zm7 0h3v4h-3z"
            }
            fill="white"
          />
          <path d="M10 17h4v1h-4z" fill="white" />
        </svg>
      )}
    </span>
  );
}

function Coin({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g transform="rotate(-12) skewY(5)">
        <ellipse cx="-5" rx="30" ry="35" fill="#38876c" stroke="#95ebbd" />
        <ellipse
          rx="30"
          ry="35"
          fill="url(#coin)"
          stroke="#deffdc"
          strokeWidth="2"
        />
        <ellipse rx="25" ry="30" fill="#217b64" stroke="#50c49b" />
        <path fill="#ccffdb" d="M-14-17h28v7H4v23h-8v-23h-10z" />
        <ellipse
          rx="18"
          ry="4"
          cy="0"
          fill="none"
          stroke="#ccffdb"
          strokeWidth="2"
        />
      </g>
    </g>
  );
}
function Note({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(-9) skewY(-6)`}>
      {[-10, -5, 0].map((i) => (
        <rect
          key={i}
          x={i - 29}
          y={-32 + i * 0.3}
          width="57"
          height="68"
          rx="8"
          fill={i ? "#524881" : "url(#note)"}
          stroke="#d6caff"
          strokeWidth="1.6"
        />
      ))}
      <path d="M-18 19H15M-18 25H1" stroke="#d9cfff" strokeWidth="3" />
      <rect x="-12" y="-10" width="23" height="18" rx="4" fill="#faf6ff" />
      <path
        d="M-7-10v-5a7 7 0 0 1 14 0v5"
        fill="none"
        stroke="white"
        strokeWidth="4"
      />
      <circle r="2.7" cy="-2" fill="#7f66b9" />
    </g>
  );
}
export function Flow({ step }: { step: number }) {
  return (
    <div className="flow">
      <svg
        viewBox="0 0 680 208"
        role="img"
        aria-label={
          [
            "Public deposit becomes a private note",
            "One input funds private worker notes",
            "Private earnings leave the pool",
          ][step]
        }
      >
        <defs>
          <linearGradient id="coin" x2="1" y2="1">
            <stop stopColor="#daffe0" />
            <stop offset="1" stopColor="#3dda94" />
          </linearGradient>
          <linearGradient id="note" x2="0.8" y2="1">
            <stop stopColor="#cabaff" />
            <stop offset="1" stopColor="#7251bd" />
          </linearGradient>
          <linearGradient id="face" x2="0.25" y2="1">
            <stop stopColor="#96ffc9" stopOpacity=".65" />
            <stop offset="1" stopColor="#40db9f" stopOpacity=".25" />
          </linearGradient>
          <linearGradient id="rim">
            <stop stopColor="#2a9171" />
            <stop offset=".48" stopColor="#87ffce" />
            <stop offset=".5" stopColor="#3eca99" />
            <stop offset="1" stopColor="#16624d" />
          </linearGradient>
          <radialGradient id="glow">
            <stop stopColor="#49efab" stopOpacity=".44" />
            <stop offset="1" stopColor="#33ae89" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="340" cy="106" rx="190" ry="112" fill="url(#glow)" />
        {[110, 340, 570].map((x) => (
          <ellipse
            key={x}
            cx={x}
            cy="134"
            rx="70"
            ry="23"
            fill="url(#glow)"
            opacity=".53"
          />
        ))}
        <path
          d="M154 91H526"
          stroke="#93f4bf"
          strokeDasharray="4 6"
          strokeWidth="1.6"
          className="moving"
        />
        {[205, 482].map((x) => (
          <path
            key={x}
            d={`M${x} 85l7 6-7 6`}
            stroke="#b6ffc3"
            strokeWidth="2.5"
            fill="none"
          />
        ))}
        {step === 0 ? <Coin x={110} y={90} /> : <Note x={110} y={90} />}
        {[32, 16, 0].map((i) => (
          <g key={i} transform={`translate(340 ${87 + i})`}>
            <path
              d="M-83 0v9q0 5 8 9l66 31q9 4 18 0l66-31q8-4 8-9V0Z"
              fill="url(#rim)"
              opacity=".8"
              stroke="#abffdd"
            />
            <path
              d="M-76-6-9-37q9-4 18 0L76-6q14 6 0 12L9 37q-9 4-18 0L-76 6q-14-6 0-12Z"
              fill="#165a4a"
              stroke="#c1ffe4"
              strokeWidth="1.5"
            />
            <path
              d="M-76-6-9-37q9-4 18 0L76-6q14 6 0 12L9 37q-9 4-18 0L-76 6q-14-6 0-12Z"
              fill="url(#face)"
            />
          </g>
        ))}
        <g transform="translate(340 59)">
          <path
            d="M0-36Q16-24 36-23C36 16 30 29 0 43Q-36 30-36-23Q-15-24 0-36Z"
            fill="#15644b"
            stroke="#99ffbc"
            strokeWidth="2"
          />
          <path
            d="M0-30Q16-19 30-18Q30 22 0 36Q-30 22-30-18Q-16-19 0-30Z"
            fill="url(#coin)"
          />
          <path
            d="M0-30Q16-19 30-18Q30 22 0 36Z"
            fill="#36c283"
            opacity=".55"
          />
          <path
            d="M-13 0l9 9 17-19"
            stroke="#105641"
            strokeWidth="6"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        {step === 2 ? <Coin x={570} y={90} /> : <Note x={570} y={90} />}
        {[
          [269, 40],
          [408, 53],
          [218, 130],
          [468, 118],
          [140, 44],
          [530, 59],
          [292, 148],
          [394, 134],
        ].map(([x, y], i) => (
          <path
            key={x}
            transform={`translate(${x} ${y}) scale(${i % 2 ? 0.55 : 1})`}
            d="M0-7 2-2 7 0 2 2 0 7-2 2-7 0-2-2Z"
            fill="#b5ffce"
          />
        ))}
        {[
          ["EVM wallet", "Shielded pool", "Private note"],
          ["Boss note", "Private payout", "Worker notes"],
          ["Worker note", "Unshield", "EVM wallet"],
        ][step].map((t, i) => (
          <text
            x={110 + i * 230}
            y="190"
            textAnchor="middle"
            key={t}
            fill="#ecfffa"
            fontSize="15"
            fontWeight="650"
          >
            {t}
          </text>
        ))}
      </svg>
    </div>
  );
}
