# Model-driven Autopilot

The Autopilot steers each turn by adding a short section to the system prompt (Pi's `before_agent_start` hook), and the model picks and loads the Stage's skill. We did not rewrite the user's message into a `/skill:` command (Pi's `input` hook), because telling a feature request from a question in free text is a judgement call that keyword rules get wrong. What *is* deterministic, which Stage comes next given the feature's recorded state, lives in tested pure code and is fed into that prompt section.

## Considered Options

- **Deterministic input rewriting**: predictable and cheap, but misroutes anything its rules did not anticipate, and a misroute silently starts the wrong Stage.
