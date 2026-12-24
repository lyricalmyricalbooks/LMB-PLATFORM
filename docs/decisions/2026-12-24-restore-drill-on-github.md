# The monthly restore drill runs on GitHub

24 December 2026, Julian: "Run it from GitHub, and once now".

The drill that proves a backup really opens failed on 1 December with "The caller does not have permission". It makes a
scratch database, fills it from the backup and removes it. The server's account can only copy data out.

- **Chosen:** the server asks for the drill, and GitHub's "Shared system" workflow runs it with the deploy sign-in, which
  already readies whole projects. No account gets a new permission.
- **Turned down:** giving the server's account the right to make and remove databases. It is online all the time, and a
  mistake there could remove a real shop's data.
- The control room's "Try one now" button never worked on the live server (that job was not in the server's list). It now
  asks the same way.
- A failed drill no longer uses up the month: it can be tried again, on the same shop first.

How it works: `services/health/README.md`, "Every month".
