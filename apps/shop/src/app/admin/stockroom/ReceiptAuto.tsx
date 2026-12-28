// Receipt finder, collecting new ones: Gmail set up once to send each new receipt to the shop's address as it arrives.
import { ExternalLink } from "lucide-react";
import { Drawer, SecondaryButton } from "../riso/components";
import { CopyLine, MailPick, type MailKind } from "./ReceiptStart";
import { GMAIL_FILTERS, GMAIL_FORWARDING, gmailRule } from "./receiptSort";
import type { InboxView } from "./receiptInboxApi";

function saveRule(address: string) {
  const url = URL.createObjectURL(new Blob([gmailRule(address)], { type: "application/xml" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "receipts-rule-for-gmail.xml" });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
const Out = ({ href, children }: { href: string; children: string }) => <a className="rp-btn rp-btn-secondary rp-btn-sm" href={href} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden /> {children}</a>;

export function ReceiptAuto({ view, mail, onMail, busy, onCodeUsed, onClose }: { view: InboxView; mail: MailKind; onMail: (m: MailKind) => void; busy: boolean; onCodeUsed: () => void; onClose: () => void }) {
  const code = view.gmailCode?.code;
  return (
    <Drawer open onClose={onClose} title="Collect new receipts automatically" description="Set it up once. Each new receipt is sent here as it arrives.">
      <div className="rp-rf-auto">
        <MailPick mail={mail} onMail={onMail} />
        {mail === "gmail" ? <ol className="rp-rf-steps">
          <li data-done={code ? "" : undefined}><b>Add your receipts address in Gmail</b>{code ? <p>Done. Gmail sent a code to check it’s you.</p> : <><p>Press Add a forwarding address, and paste this.</p><CopyLine text={view.address} label="Copy your receipts address" /><Out href={GMAIL_FORWARDING}>Open Gmail’s forwarding page</Out></>}</li>
          <li><b>Type Gmail’s code</b>{code ? <><p>Type it on the same Gmail page.</p><span data-code=""><CopyLine text={code.replace(/^(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3")} label="Copy the code" /></span><span className="rp-rf-row2"><Out href={GMAIL_FORWARDING}>Open Gmail’s forwarding page</Out><SecondaryButton size="sm" busy={busy} onClick={onCodeUsed}>I’ve typed it</SecondaryButton></span></> : <p role="status">The code shows up here a minute or two after step 1. Already typed it? Go on to step 3.</p>}</li>
          <li><b>Bring in the receipts rule</b><p>We made the rule for you. Save the file, then choose Import filters at the bottom of Gmail’s filters page.</p><span className="rp-rf-row2"><SecondaryButton size="sm" onClick={() => saveRule(view.address)}>Save the rule</SecondaryButton><Out href={GMAIL_FILTERS}>Open Gmail’s filters page</Out></span></li>
        </ol> : <ol className="rp-rf-steps">
          <li><b>Make a new rule in your email</b><p>{mail === "outlook" ? "In Outlook, open Settings, then Mail, then Rules." : mail === "apple" ? "In Mail, open Settings, then Rules, then Add Rule." : "Look for Rules or Filters in your email’s settings."}</p></li>
          <li><b>Choose emails with these words in the subject</b><CopyLine text="receipt, invoice, order confirmation" label="Copy the words" /></li>
          <li><b>Forward them to your receipts address</b><CopyLine text={view.address} label="Copy your receipts address" /></li>
        </ol>}
        <p className="rp-rf-foot">You can turn this off in your email at any time. Nothing is added to your books until you say so.</p>
      </div>
    </Drawer>
  );
}
