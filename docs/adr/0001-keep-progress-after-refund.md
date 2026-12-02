# Keep a Student's Progress after a Refund

When an Admin approves a Refund Request, the Enrollment ends, so the Student loses access. Their Progress (lessons completed, video watched, quiz attempts) is kept, not deleted, and comes back if they buy the course again. We chose this because Refund Eligibility is measured from Progress (under 2 hours watched, under half the lessons completed). Deleting it would reset both limits and let a Student watch, get a Refund and buy again indefinitely. Deleting would also change instructor analytics after the fact.

## Considered Options

- **Delete Progress on Refund.** Rejected: it breaks Refund Eligibility and can't be undone.
- **Keep Progress for eligibility and analytics, but start the Student from zero if they buy again.** Rejected: it costs a returning Student their work and gains nothing.

## Consequences

- Approval must end the Enrollment, not just mark the Refund Request. A remaining Enrollment row blocks buying again.
- Progress made while a Refund Request is open still counts. The Admin review screen shows it so the Admin can take it into account.
- Still open: whether Refund Eligibility on a later Purchase counts all past Progress or only activity since that Purchase.
