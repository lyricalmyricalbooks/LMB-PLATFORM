import { getCopy } from "./storeCopy";

export function JournalFailure({ design, retry }: { design: any; retry: () => void }) {
  return <div role="alert" className="fm-journal-note">
    <p>{getCopy(design, "journalLoadError")}</p>
    <button type="button" className="fm-btn px-6 min-h-[44px] mt-4" style={{ border: "1px solid currentColor" }} onClick={retry}>{getCopy(design, "journalRetry")}</button>
  </div>;
}
