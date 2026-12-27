import { useState } from "react";
import { Check } from "lucide-react";
import { TileArt } from "../riso/tileArt";
import { friendlyError } from "../studio/friendlyError";
import { useShareShop } from "./shareShop";
import { weekMessage, type WeekJob } from "./startWeek";
import "./startHome.css";

/** The first week's one job today, in Home's big tile. */
export function WeekLead({ jobs, name, address, onDone, onSkip, onGo }: {
  jobs: WeekJob[]; name: string; address: string;
  onDone: (job: WeekJob) => Promise<void>;
  onSkip: (job: WeekJob) => Promise<void>;
  /** Google and adding more open a page; they tick themselves once it is done. */
  onGo: (job: WeekJob) => void;
}) {
  const job = jobs.find((j) => j.state === "todo"), left = jobs.filter((j) => j.state === "todo").length;
  const share = useShareShop(address, name);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  if (!job) return null;
  const run = async (what: (job: WeekJob) => Promise<void>) => {
    setBusy(true); setProblem("");
    try { await what(job); } catch (e) { setProblem(friendlyError(e, "save that")); } finally { setBusy(false); }
  };
  const goes = job.id === "google" || job.id === "more";
  return (
    <section className="rp-start-lead" data-tone="mint" data-week={job.id} data-start-next="" aria-label="Your first week">
      <small>Your first week, {left} left</small>
      <h2>{job.title}</h2>
      <p>{job.why}</p>
      {job.id === "tell" && (
        <div className="rp-start-message">
          <span>{weekMessage(name, share.shown)}</span>
          <button type="button" className="rp-setup-pill" data-quiet="" onClick={() => void share.copy(weekMessage(name, share.url))}>{share.said || "Copy it"}</button>
        </div>
      )}
      <div className="rp-start-acts">
        <button type="button" className="rp-setup-pill" data-big="" disabled={busy} onClick={() => (goes ? onGo(job) : void run(onDone))}>{job.press}</button>
        <button type="button" className="rp-start-quiet" disabled={busy} onClick={() => void run(onSkip)}>Skip this one</button>
      </div>
      {problem && <p role="alert" className="rp-stage-error">{problem}</p>}
      {job.id !== "tell" && <TileArt name={job.art} />}
    </section>
  );
}

/** All four, so it is plain how much is left. */
export function WeekList({ jobs }: { jobs: WeekJob[] }) {
  const now = jobs.find((j) => j.state === "todo");
  return (
    <section className="rp-start-week" aria-labelledby="start-week">
      <h2 id="start-week">Your first week</h2>
      <ol>{jobs.map((j) => (
        <li key={j.id} data-now={j === now || undefined} aria-current={j === now ? "step" : undefined}>
          <i data-state={j.state === "done" ? "done" : undefined} aria-hidden="true">{j.state === "done" && <Check size={17} strokeWidth={2.4} />}</i>
          <span><strong>{j.title}</strong>{j.state !== "todo" && <small>{j.state === "skipped" ? "Skipped" : "Done"}</small>}</span>
        </li>
      ))}</ol>
    </section>
  );
}
