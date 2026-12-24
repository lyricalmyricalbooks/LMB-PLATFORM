// How one launch went: what sold by the end of the first day, who bought it, launch day hour by hour, and who is still
// waiting. The counting is the server's (functions/launchResults.js).
import { MONEY_SIGN } from "../moneySign";
import { handOver } from "../helper/handOver";
import { Bars, Board, BoardTile } from "../riso/board";
import { PageActions, PageHead, SecondaryButton } from "../riso/components";
import type { LaunchResults, OneLaunch } from "./launchesApi";
import { clockWords, dayWords } from "./launchDates";
import { buyerRows, hourBars, soldLine, takingsWords } from "./resultWords";

export function AfterLaunch({ launch, results, onBack, onDownload }: { launch: OneLaunch; results: LaunchResults; onBack: () => void; onDownload: () => void }) {
  const { list, waiting } = results;
  const write = () => {
    handOver("newsletter", { subject: `${launch.title} is still here`, body: "", to: "launch", group: { id: launch.id, name: launch.title }, productIds: [launch.id] });
    window.location.hash = "newsletter";
  };
  const rows = buyerRows(results), most = Math.max(1, ...rows.map((r) => r.people));
  return (
    <div className="es-page lm">
      <PageHead title={launch.title} description={`Went on sale ${dayWords(launch.launchedAt)} at ${clockWords(launch.launchedAt)}.`} back={{ label: "Launches", onClick: onBack }} />
      {list.of > 0 && <PageActions><SecondaryButton onClick={onDownload}>Download the list</SecondaryButton></PageActions>}
      <Board label="How it went" wide>
        <BoardTile title={results.over ? "Sold by the end of the first day" : "Sold so far"} tone="mint" className="lm-next lm-short" media={launch.photo ? <img className="lm-hero" src={launch.photo} alt="" /> : undefined}>
          <p className="rp-btile-big">{takingsWords(results.money, MONEY_SIGN)}</p>
          <p className="rp-btile-line">{soldLine(results)}</p>
        </BoardTile>
        <BoardTile title="Still waiting" tone="lilac" phone>
          <p className="rp-btile-big">{waiting.toLocaleString("en-US")}</p>
          <p className="rp-btile-note">{!list.of ? "Nobody was on the list for this one" : waiting ? "joined the list and haven't bought" : "Everyone on the list has bought it"}</p>
          {waiting > 0 && <div className="rp-btile-foot"><SecondaryButton onClick={write}>Write to them</SecondaryButton></div>}
        </BoardTile>
      </Board>
      {results.orders > 0 && (
        <div className="lm-half">
          <section className="bb-card lm-from" aria-labelledby="lm-who"><h2 id="lm-who">Who bought</h2>
            <ul>
              {rows.map((r) => (
                <li key={r.name}><i data-tone={r.tone} data-none={r.people ? undefined : ""} style={{ width: `${Math.max(9, (r.people / most) * 100)}%` }}>{r.people.toLocaleString("en-US")}</i>
                  <span><b>{r.name}</b><em>{r.of}</em></span><strong>{takingsWords(r.money, MONEY_SIGN)}</strong></li>
              ))}
            </ul>
          </section>
          <section className="bb-card lm-hours" aria-labelledby="lm-hour"><h2 id="lm-hour">Launch day, hour by hour</h2>
            <Bars ends label="Orders each hour on launch day" bars={hourBars(results.hours, launch.launchedAt)} />
          </section>
        </div>
      )}
    </div>
  );
}
