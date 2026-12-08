# pi-code-harness

A Pi package that runs the Strategic Programming Workflow: a fixed sequence of **Stages** that takes an idea to reviewed, tested code.

## Language

**Stage**:
One step of the workflow, carried out by one skill: setup, grill, spec, tickets, tdd, implement, code-review.
_Avoid_: Phase, step, skill (a skill is the tool a Stage uses, not the Stage itself)

**Autopilot**:
The part of the harness that, on every user message, decides whether the message enters the workflow and, if so, which **Stage** runs next.
_Avoid_: Engine, orchestrator, router, pipeline

**Triage**:
The **Autopilot**'s first decision on a message: answer it directly (a question, an explanation, a trivial edit) or send it into the **Stages** (a feature, a bug, a change request).
_Avoid_: Classification, filter

**Gate**:
A point between **Stages** where the **Autopilot** stops and waits for the user's approval before continuing. There are four: end of grill, spec approval, tickets approval, and the review decision (fix the findings or mark the **Feature** done).
_Avoid_: Checkpoint, approval step

**Feature**:
One unit of work the **Autopilot** carries through the **Stages**, from the message that started it until it is done or the user abandons it. Only one **Feature** is active at a time.
_Avoid_: Task, project, epic

**Feature State**:
The **Autopilot**'s own record of a **Feature**: its current **Stage**, the **Gates** passed, where its spec and tickets live, and the commit it started from. The issue tracker holds the spec and tickets; the **Feature State** only points to them.
_Avoid_: Progress, status file
