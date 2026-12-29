import { useEffect, useRef } from "react";
import { useConfirm } from "../riso/components";

export type Unsaved = { current: boolean };

/** For a page whose open form can be replaced by a request from elsewhere (handOver.ts): asks first when it holds typed work. Render `node` beside the form. */
export function useReplaceForm(message: string) {
  const unsaved = useRef(false);
  const [ask, node] = useConfirm();
  const mayReplace = async () => !unsaved.current || ask({ title: "Leave without saving?", message, confirmLabel: "Leave without saving" });
  return { unsaved, mayReplace, node };
}

/** The form's side: says whether it holds work that isn't saved, for as long as it is on screen. */
export function useTellUnsaved(unsaved: Unsaved | undefined, dirty: boolean) {
  useEffect(() => {
    if (!unsaved) return;
    unsaved.current = dirty;
    return () => { unsaved.current = false; };
  }, [unsaved, dirty]);
}
