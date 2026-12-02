# Cadence Glossary

An online course platform where Instructors publish courses and Students buy and work through them.

## Language

### People

**User**:
Any account on Cadence, whatever its role.
_Avoid_: Account, member

**Student**:
A User who takes courses.
_Avoid_: Learner, user (when the role matters)

**Instructor**:
A User who creates and publishes courses.

**Admin**:
A User who runs the Cadence platform itself. Never used for the team role.
_Avoid_: Platform admin, superuser

**Buyer**:
The User who made a given Purchase. Not necessarily a Student of that course: a Team Admin can buy Seats for others.
_Avoid_: Customer, purchaser

### Learning

**Progress**:
A Student's record in a course: lessons completed, video watched and quizzes attempted. It belongs to the Student, not to an Enrollment, so it outlives a Refund and comes back if they buy again.
_Avoid_: History, completion (when meaning the whole record)

### Purchasing

**Purchase**:
A record that a Buyer paid for a course: how much, and from which country.
_Avoid_: Order, transaction, enrollment

**Enrollment**:
A Student's access to a course. It may come from their own Purchase or from a Claimed Seat, and is distinct from paying.
_Avoid_: Purchase, registration, subscription

**Team**:
A group of Users built around Seats bought together.

**Team Admin**:
The member of a Team who bought its Seats and manages them.
_Avoid_: Admin (bare), owner, manager

**Seat**:
One place in a course, bought as part of a team Purchase, that one Student can Claim.
_Avoid_: Coupon, voucher, licence

**Seat Code**:
The unique code in a Seat's link that a Student uses to Claim it.
_Avoid_: Coupon code, redeem code

**Claim**:
A Student taking a Seat, which gives them an Enrollment. A Claimed Seat belongs to the Team, not to the Student.
_Avoid_: Redeem

### Regional pricing

**PPP Tier**:
A country's pricing band, which sets how much off the list price a Purchase from that country gets.
_Avoid_: Discount tier, region

**PPP Price**:
The reduced price a Purchase was made at because of its country's PPP Tier.
_Avoid_: Discount, discounted price, sale price

**PPP Block**:
Denying a Student access to an Enrollment bought at a PPP Price when it is used from a different country than the Purchase.
_Avoid_: Geo-block, country lock

### Refunds

**Refund Request**:
A Buyer's ask to get their money back for one Purchase, in their own words. It is either open, approved, or declined, and only an Admin decides it. Declining needs a note from the Admin, which the Buyer receives; they may open a new Refund Request afterwards while the Purchase still has Refund Eligibility. For a solo Purchase the Buyer is also the Student.
_Avoid_: Cancellation, Reversal, Chargeback, return, money-back request

**Refund**:
Money actually given back for a Purchase. Exists only when a Refund Request is approved. Approval ends the Enrollment that Purchase gave and removes the Student's course rating; their Progress and comments are kept. Access continues while the request is open. Cadence records the Refund; the money itself is returned outside Cadence.
_Avoid_: Cancellation, Reversal, Chargeback, cashback

**Refund Window**:
The 14 calendar days after a Purchase, counted in whole days, during which a Refund Request may be opened. It limits opening only: a request opened inside the window can still be decided after it closes.
_Avoid_: Cancel window

**Refund Eligibility**:
Whether a Purchase may receive a Refund Request right now: it is inside the Refund Window, the Student has watched under 2 hours and completed under half the lessons, and none of its Seats has been Claimed. One Claimed Seat makes the whole Purchase ineligible; there are no partial Refunds.
_Avoid_: Cancellation offer

**Refundable Amount**:
What a Refund for a Purchase would pay out: always the amount actually paid for it.
