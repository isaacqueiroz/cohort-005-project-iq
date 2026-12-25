# A Completion stands once reached

A module or course Completion is recorded at the moment a Student's own action finishes its last lesson, and is not recalculated when an Instructor later adds or deletes lessons. A Student can therefore be complete with unfinished lessons, or show 100% without being complete if the only lesson they had left was deleted; we accept both so that a Completion is never taken away and editing a course never sends Milestone Notifications.

## Considered Options

- **Work it out from the current lessons each time**: rejected, because adding a lesson would undo Completions, and deleting one would complete many Students at once.
