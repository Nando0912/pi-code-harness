# The Autopilot keeps its own Feature State

Specs and tickets are published to whatever issue tracker setup chose (GitHub by default), so the repo's files alone cannot tell the Autopilot which Stage a Feature is in. We keep a small local Feature State file per Feature, holding the Stage, the passed Gates, links to the spec and tickets, and the start commit, and treat it as the Autopilot's source of truth, with the tracker holding the content.

## Considered Options

- **Local-markdown tracker only**: simplest, but locks Autopilot users out of GitHub and GitLab trackers.
- **Query the tracker every turn**: no duplicated state, but slow, needs the network on every message, and is coupled to each tracker's CLI.
