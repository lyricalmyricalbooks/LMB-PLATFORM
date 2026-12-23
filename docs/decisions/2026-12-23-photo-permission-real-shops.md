# The storage rules may read a shop's record, for real shops too

Every photo and file upload was refused, because the storage rules look up who owns a shop and Google's storage service
had no permission to read that record. The setup steps now give it (`setup/sharedProject.js`, step 12).

- 23 December 2026: the owner said yes for the test shops. Tried on Test Goods: four product photos uploaded and stayed.
- Same day: the owner said yes for the real shops' project too, so the step is no longer limited to the test project.

It is one role (`roles/firebaserules.firestoreServiceAgent`) for Google's own storage service. To undo it, remove that
role from the project; uploads are then refused again.
