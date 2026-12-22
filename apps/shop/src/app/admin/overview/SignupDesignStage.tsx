// Get started's look step for a press that designed its website before the store was made (join/ › Design my shop
// first). The design is put on as soon as the step shows: published, because the shop is still private, so the press
// sees in its own shop exactly what it made. A failure offers Try again, or the look gallery instead.
import { useEffect, useRef, useState } from "react";
import { openWorkspace, publishDesign, ThemeConflictError } from "../themeStore";
import { designWelcomeTheme } from "../setupHandover";
import type { WelcomeDone } from "../firstWeek";
import { LoadingState } from "../riso/components";
import { ShopWindow, StageFrame } from "./StageFrame";
import { WizardActions } from "./WizardActions";

/** Publish the design, retried once when another tab saved in between. */
export async function putOnDesign(design: Record<string, any>, settings: any): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    const ws = await openWorkspace(settings);
    try {
      await publishDesign(ws, design, ws.rev);
      return;
    } catch (error) {
      if (!(error instanceof ThemeConflictError) || attempt >= 1) throw error;
    }
  }
}

export function SignupDesignStage({ design, settings, onDone, onPickLook }: {
  design: Record<string, any>;
  settings: any;
  onDone: (welcome: WelcomeDone) => Promise<void>;
  onPickLook: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const started = useRef(false);
  const run = async () => {
    setFailed(false);
    try {
      await putOnDesign(design, settings);
      await onDone({ theme: designWelcomeTheme(design), at: new Date().toISOString() });
    } catch {
      setFailed(true);
    }
  };
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run();
  }, []);
  return (
    <StageFrame title={failed ? "Your design isn't on yet" : "Putting on your design"} sub={failed ? "Nothing is lost. Try again, or pick another website for now." : "The website you made before your shop was ready."}
      preview={{ tone: "apricot", caption: "Your design", body: <ShopWindow starter={designWelcomeTheme(design)} />, strip: { title: "Your design", note: "The one you made" } }}>
      {failed
        ? <>
          <p role="alert" className="rp-stage-error">Your design couldn't be put on yet.</p>
          <WizardActions primary={{ label: "Try again", onClick: () => void run() }} later={{ label: "Pick another website", onClick: onPickLook }} />
        </>
        : <LoadingState label="Putting on your design…" />}
    </StageFrame>
  );
}
