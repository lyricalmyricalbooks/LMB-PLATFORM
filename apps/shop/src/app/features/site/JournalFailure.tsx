import { getCopy } from "./storeCopy";

export function JournalFailure({ design, retry }: { design: any; retry: () => void }) {
  return <div role="alert" className="space-y-3">
    <p>{getCopy(design, "journalLoadError")}</p>
    <button type="button" className="border rounded-full min-h-[44px] px-5" onClick={retry}>{getCopy(design, "journalRetry")}</button>
  </div>;
}
