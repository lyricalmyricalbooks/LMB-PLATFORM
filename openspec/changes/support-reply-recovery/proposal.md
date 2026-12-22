# Recover failed support replies

After checking delivery, staff can confirm a retry of the most recent unanswered-by-customer reply. The server requires a matching retryable failure and ticket revision, records the operator and claims that failure before sending the original message with its existing key. Unknown delivery and interrupted claims require manual investigation.

Run node --test services/support/support.test.js. Deploy server and Control Room together. Revert both to remove the action. Existing threads tolerate the optional replyRetry field.
