# Design

## Context

Today `/` needs a sign-in, and `src/proxy.ts` sends every visitor to `/sign-in`. The empty list has a short text and an example that fills in the form.

## Goals / Non-Goals

**Goals:** what the proposal lists.

**Non-Goals:** open registration, prices, real debates of users on the page, statistics about visitors.

## Decisions

- **One address, three looks.** The server chooses by the session and the number of debates, so nothing jumps after the page loads.
- **One family look.** All three use the same headline style and the same two persona colours as the debate page.
- **Visitor: show, do not tell.** A strong headline, then a short example debate where one persona changes its mind and says why. Then three steps, what makes it different (honest personas, you steer, sources and cost), and the sign-in button. It says that access is by invitation.
- **New user: a lesson of three steps.** Choose a topic, watch and steer, estimate the outcome. Each step shows the real control that the user will meet. The main button opens the example form.
- **User with debates: work first.** The list and "New discussion" stay at the top. Below is one short tip about something that the user can try.
- **The example debate is fixed text** in both message files, with the mark "Example". It costs nothing and never pretends to be a real debate.
- **Only `/` opens for visitors.** Every other page and API stays closed.

## Risks / Trade-offs

- [The page is public, so search engines can find it] → the owner decides before the release of this change if search engines may list it
- [A visitor signs in but is not on the list] → the page says "by invitation" next to the button
- [A catchy text can promise too much] → no claim that Arguer finds the truth: it helps to get closer to it
