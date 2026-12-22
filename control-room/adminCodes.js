// Takes the authenticator code off the control room's own people, so Google alone signs them in (22 December 2026,
// Julian's choice). Before that date the room made each of them add an authenticator app to their platform sign-in, and
// Google sign-in keeps asking for its code for as long as the app is on the account, whatever the page does.
//
// The web door does this each time it starts (server/main.js). It is safe to repeat: someone with no app is left alone.
// Only the addresses in the server's own settings are touched, only on the platform's own sign-in list, never a shop's.
import { controlRoomAdmins } from "./controlRoom.js";
import { controlRoomPeople } from "./people.js";

/** `identity` is clients/identity.js. -> how many codes were taken off. One person's failure doesn't stop the rest. */
export async function takeOffAdminCodes({ env, identity, projectId, log = console.error }) {
  const people = new Set([...controlRoomAdmins(env), controlRoomPeople(env).backupPerson].filter(Boolean));
  let removed = 0;
  for (const email of people) {
    try {
      removed += (await identity.removeSecondSteps(projectId, email)).removed;
    } catch (error) {
      log(`A control-room sign-in may still ask for a code: ${error?.message ?? error}`);
    }
  }
  return removed;
}
