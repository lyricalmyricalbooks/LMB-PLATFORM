// The stockroom's two databases in the shop's project, opened in one place so every reader and writer reaches the same
// ones. On the demo shop both are pointed at the local emulators: lib/firebase.ts only connects the project's default
// Firestore database, and without this the stockroom pages waited on Google for ever.
import type { FirebaseApp } from "firebase/app";
import { connectDatabaseEmulator, getDatabase, type Database } from "firebase/database";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";

import { app } from "../../../lib/firebase";
import { emulators, type EmulatorSettings } from "../../../lib/emulators";

const connected = new WeakSet<object>();

function once<T extends object>(store: T, connect: (store: T) => void): T {
  if (!connected.has(store)) { connected.add(store); connect(store); }
  return store;
}

export function stockroomFirestore(name: string | undefined, settings: EmulatorSettings | null = emulators, of: FirebaseApp = app): Firestore {
  // The default database is already connected by lib/firebase.ts.
  if (!name) return getFirestore(of);
  const store = getFirestore(of, name);
  return settings ? once(store, (fs) => connectFirestoreEmulator(fs, settings.host, settings.ports.firestore)) : store;
}

export function stockroomDatabase(url: string, settings: EmulatorSettings | null = emulators, of: FirebaseApp = app): Database {
  const store = getDatabase(of, url);
  return settings ? once(store, (rt) => connectDatabaseEmulator(rt, settings.host, settings.ports.database)) : store;
}
