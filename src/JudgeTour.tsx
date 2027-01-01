import { useEffect, useRef, useState } from "react";

const KEY = "anomapay-agent-desk.judge-tour";

export const judgeSteps: { title: string; text: string; criterion: string }[] = [
  {
    title: "Play the round",
    text: "Click Shield funds, then Pay privately. The desk compiles a real multi-recipient ARM payout with change.",
    criterion: "AnomaPay integration or use",
  },
  {
    title: "Compare who sees what",
    text: "Switch View as to Research, then External Observer, then Auditor. Each role sees a different part of the same round.",
    criterion: "Ease of use",
  },
  {
    title: "Check a receipt",
    text: "As Boss Agent, export a receipt, open Verify Receipt and press Tamper 1 character. Verification must fail.",
    criterion: "Quality of the result",
  },
  {
    title: "Review an agent request",
    text: "Expand Agent inbox, click Load sample request, read each policy check, then approve or reject it.",
    criterion: "Real user value",
  },
  {
    title: "See the live protocol",
    text: "Expand Live BSC mainnet and press Read live pool state to see the public AnomaPay commitment tree on BSC.",
    criterion: "AnomaPay integration or use",
  },
  {
    title: "Attack the payment policy",
    text: "Expand Adversarial lab and press Run adversarial lab. Replays, cap evasion, tampered requests and hidden instructions should all be stopped or flagged.",
    criterion: "Quality of the result",
  },
];

function loadDone(): boolean[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (Array.isArray(raw))
      return judgeSteps.map((_, i) => raw[i] === true);
  } catch {
    /* ignore unreadable storage */
  }
  return judgeSteps.map(() => false);
}

export function JudgeTour() {
  const open =
    new URLSearchParams(location.search).get("judge") === "1" ||
    location.hash === "#judge";
  const [done, setDone] = useState(loadDone);
  const panel = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (open && panel.current) panel.current.open = true;
  }, [open]);
  function toggle(i: number) {
    const next = done.map((d, j) => (j === i ? !d : d));
    setDone(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage may be unavailable */
    }
  }
  const count = done.filter(Boolean).length;
  return (
    <details className="card tools judge" id="judge" ref={panel}>
      <summary>
        Judge tour · about 3 minutes · no wallet or funds
        {count > 0 && " · " + count + "/" + judgeSteps.length + " checked"}
      </summary>
      <p>
        A short path through the desk, mapped to the track's provisional judging
        criteria. Tick a step when you have tried it. The ticks stay in this
        browser only.
      </p>
      <ol className="judgeSteps">
        {judgeSteps.map((s, i) => (
          <li key={s.title}>
            <label>
              <input
                type="checkbox"
                checked={done[i]}
                onChange={() => toggle(i)}
              />
              <span>
                <strong>{s.title}.</strong> {s.text} <em>{s.criterion}</em>
              </span>
            </label>
          </li>
        ))}
      </ol>
      <p className="poolNote">
        Everything here is a local simulation except the cryptography and the
        read-only BSC check. Open <strong>Real vs simulated</strong> at the top for the
        full split.{" "}
        <a href="?demo=auto">Watch the automatic demo</a> ·{" "}
        <a href="https://mumuap.github.io/anomapay-agent-desk/demo-v3.mp4">
          Demo video (2:24)
        </a>
      </p>
    </details>
  );
}
