import { FooterMenu } from "./StoreMenu";
import type { FooterGroupShown } from "../features/site/footerNavigation";

/** The footer's link groups, each with its own heading (footerNavigation.ts decides which). */
export function GroupedFooterNavigation({ groups }: { groups: FooterGroupShown[] }) {
  return <>
    {groups.map((group, i) => <nav key={group.id} aria-label={group.heading || undefined} className={`min-w-0 sm:min-w-[10rem] grid grid-rows-subgrid row-span-2 content-start${i > 1 ? " fm-footer-later mt-8 sm:mt-0" : ""}`}
      data-studio-target="menus:footer|copy:Footer|style:footer" data-studio-label="Footer navigation groups" data-footer-group={group.id}>
      <p className="fm-footer-heading text-white/55 text-[9px] uppercase tracking-[0.3em] mb-5"><span data-studio-copy={group.copyKey}>{group.heading}</span></p>
      <div className="fm-footer-list break-words"><FooterMenu items={group.items} copyKeys={group.copyKeys} /></div>
    </nav>)}
  </>;
}
